local T_PERM1 = al_bank[0x1F]
local T_PERM2 = al_bank[0x1F + 1]
local T_ONE = al_p2[1]
local T_TWO = T_ONE + T_ONE
local T_THREE = T_TWO + T_ONE
local T_FOUR = T_TWO + T_TWO
local T_ZERO = T_ONE - T_ONE
local T_B8 = al_p2[9]
local T_B16 = al_p2[17]
local T_B24 = al_p2[25]
local T_BIAS = al_p2[16]
local T_CELL = T_ONE
local T_CODE, T_KONST, T_NP = T_ONE, T_TWO, T_THREE
local T_VA, T_UV, T_CHILD = T_FOUR, T_FOUR + T_ONE, T_FOUR + T_TWO
local T_NIL, T_FALSE, T_TRUE, T_NUM = T_ONE, T_TWO, T_THREE, T_FOUR
local T_TAGSTR, T_DESC = T_FOUR + T_ONE, T_FOUR + T_ONE + T_TWO
local T_DPOS, T_DLEN, T_DFLIP, T_DK, T_DNK, T_DIDX, T_DTAB, T_DSEL = T_ONE, T_TWO, T_THREE, T_FOUR, T_FOUR + T_ONE, T_TWO + T_FOUR, T_THREE + T_FOUR, T_FOUR + T_FOUR
-- The mark block starts past every descriptor slot, so the mark table can never
-- sit on top of the descriptor record.
local T_MARK = T_FOUR + T_FOUR + T_FOUR
-- The function's opcode table, kept beside the mark, not inside the descriptor.
local T_ROSTER = T_MARK + T_FOUR + T_FOUR + T_TWO
-- Descriptor slots after the mark: program length, string-cipher probe,
-- constant table. The slice count is written as a literal by the guard.
local T_TABLE = al_type(al_env)

local T_CODE_SALT = (al_code_salt + al_attest + al_atlas) % 16777216
local T_FAILED = false

-- A failed check poisons this VM instance permanently. Even if a payload pcall
-- catches the error, a later instruction or invocation cannot resume normally.
local function vm_fail()
  T_FAILED = true
  local missing = nil
  return missing[T_ONE]
end

local T_TICK = T_ONE * (1536 + (T_CODE_SALT % 5) * 512)
local T_STR_SALT = al_str_salt % 16777216
local T_K1 = al_isk % 16777216
local T_K2 = al_ik2 % 16777216
local T_SBOX_CODE = al_sboxfn(T_K1, T_K2, T_CODE_SALT)
local T_SBOX_STR = al_sboxfn(T_K1, T_K2, T_STR_SALT)
local T_CIPHER = al_schedfn(T_SBOX_CODE, 13, 0, 0)

-- A keyed, position- and prototype-bound resident-word check. The key and
-- expected values remain in the client, so coordinated patches can bypass it.
local function vm_wordtag(word, pc, pi, nonce)
  local key = T_SBOX_CODE[(pc * 31 + pi * 17) % 256 + T_ONE]
  local x = (word + (nonce or T_ZERO) + pc * 40503 + pi * 65521 + T_CODE_SALT + key * 257) % 4294967296
  local lo = x % 65536
  local hi = (x - lo) / 65536
  -- Bind both halves through different keyed S-box lookups before folding.
  -- This is a local integrity check, not a cryptographic MAC: its key ships.
  local a = T_SBOX_CODE[(lo + key + pc) % 256 + T_ONE]
  local b = T_SBOX_CODE[(hi + a + pi) % 256 + T_ONE]
  local mixed = (lo * 65537 + hi * 257 + T_CODE_SALT + key * 65521 + a * 16777216 + b * 65536) % 4294967296
  return (mixed + T_SBOX_CODE[(al_floor(mixed / 65536) + a + b) % 256 + T_ONE] * 257) % 4294967296
end

local function vm_tags(code, pi)
  local tags = {}
  local i = T_ONE
  while i <= #code do
    tags[i] = vm_wordtag(code[i], i, pi)
    i = i + T_ONE
  end
  return tags
end

-- The later host gate contributes to the instruction schedule. Suppressing the
-- trap alone must not turn an invalid host verdict into the normal key.
local function vm_gate(mix)
  T_CODE_SALT = (T_CODE_SALT + mix) % 16777216
  T_TICK = T_ONE * (1536 + (T_CODE_SALT % 5) * 512)
  T_SBOX_CODE = al_sboxfn(T_K1, T_K2, T_CODE_SALT)
  T_CIPHER = al_schedfn(T_SBOX_CODE, 13, 0, 0)
end

local function vm_plain(w, pi, pos)
  return (al_worddec(T_CIPHER, w) - (pos * 40503 + 12345 + pi * 65521) % 4294967296) % 4294967296
end

-- Two keyed lookup stages and high-order PC/prototype domains diversify field
-- masks beyond the old 256-position cycle. Values are still observable at
-- dispatch; this is not a cryptographic authentication mechanism.
local function vm_opmask(pi, pos, field, prior)
  local page = al_floor(pos / 256)
  local region = al_floor(pi / 256)
  local index = (pi * 41 + pos * 67 + field * 79 + prior * 3 + page * 19 + region * 23) % 256
  local first = T_SBOX_CODE[index + T_ONE]
  local second = T_SBOX_CODE[(first + prior * 7 + pos + page * 31 + field * 43) % 256 + T_ONE]
  return (first + second + pi * 13 + pos * 29 + field * 47 + prior * 5 + page * 17 + region * 37) % 256
end

-- Pin the encrypted representation at prototype initialization and recheck it
-- before each lazy decode. This detects uncoordinated resident edits only: an
-- attacker controlling the interpreter can also replace the expected tag.
local function vm_consttag(s, pi, ci)
  local h = (T_STR_SALT + pi * 8191 + ci * 131 + #s * 257) % 16777216
  local i = T_ONE
  while i <= #s do
    local b = al_byte(s, i)
    h = (h * 257 + b * (i % 251 + T_ONE) + T_SBOX_STR[(b + i + ci) % 256 + T_ONE]) % 16777216
    i = i + T_ONE
  end
  return h
end

local function vm_plainstr(s, pi, ci)
  local t = al_schedfn(T_SBOX_STR, 11, pi, ci)
  local n = #s
  local state = t[4]
  local out = {}
  local i = T_ONE
  local previous = T_ZERO
  local feedback = T_ZERO
  local factor = T_ONE + T_TWO * (T_STR_SALT % T_FOUR)
  local stride = 13 + T_TWO * (T_STR_SALT % 7)
  local domain = (pi * 3 + ci * 5) % 256
  while i <= n do
    -- Match the encoder's ciphertext feedback across four-byte blocks.
    state = al_wordenc(t, (state + previous * 65537 + feedback * 257 + i * 257 + domain * 4099) % 4294967296)
    local b1 = (state - state % 16777216) / 16777216
    local b2 = (state - state % 65536) / 65536 - b1 * 256
    local b3 = (state - state % 256) / 256 - b1 * 65536 - b2 * 256
    local b4 = state % 256
    local c = al_byte(s, i)
    out[i] = al_char((c - b1 - previous * factor - i * stride - domain) % 256) previous = c feedback = (feedback * 33 + c + i) % 65536
    if i + T_ONE <= n then c = al_byte(s, i + T_ONE) out[i + T_ONE] = al_char((c - b2 - previous * factor - (i + T_ONE) * stride - domain) % 256) previous = c feedback = (feedback * 33 + c + i + T_ONE) % 65536 end
    if i + T_TWO <= n then c = al_byte(s, i + T_TWO) out[i + T_TWO] = al_char((c - b3 - previous * factor - (i + T_TWO) * stride - domain) % 256) previous = c feedback = (feedback * 33 + c + i + T_TWO) % 65536 end
    if i + T_THREE <= n then c = al_byte(s, i + T_THREE) out[i + T_THREE] = al_char((c - b4 - previous * factor - (i + T_THREE) * stride - domain) % 256) previous = c feedback = (feedback * 33 + c + i + T_THREE) % 65536 end
    i = i + T_FOUR
  end
  return al_concat(out)
end

-- Interleave the sealed resident words across four prototype-rotated shards.
-- Logical PCs remain stable, including jumps into the middle of a block.
local function vm_laneoffset(pi)
  return (pi + T_SBOX_CODE[(pi * 37) % 256 + T_ONE]) % T_FOUR
end

local function vm_shard(code, pi)
  local offset = vm_laneoffset(pi)
  local shards = {{}, {}, {}, {}}
  local i = T_ONE
  while i <= #code do
    local lane = (i - T_ONE + offset) % T_FOUR + T_ONE
    local row = al_floor((i - T_ONE) / T_FOUR) + T_ONE
    shards[lane][row] = code[i]
    i = i + T_ONE
  end
  return shards
end

local function vm_shardget(shards, pc, pi)
  return shards[(pc - T_ONE + vm_laneoffset(pi)) % T_FOUR + T_ONE][al_floor((pc - T_ONE) / T_FOUR) + T_ONE]
end

-- The stack machine's two slots. Shared, not per-invocation: the decoded fields
-- are copied into locals before the instruction can re-enter the interpreter, so
-- nothing carries state across a call.
local T_ST = {}

local T_ENV = al_env
-- Snapshot a small set of core host functions after the loader's host checks.
-- This detects replacement after initialization, not hooks already installed
-- before the snapshot or a coordinated modification of the check itself.
local T_ENVKEYS = {
  al_char(116)..al_char(121)..al_char(112)..al_char(101),
  al_char(112)..al_char(99)..al_char(97)..al_char(108)..al_char(108),
  al_char(120)..al_char(112)..al_char(99)..al_char(97)..al_char(108)..al_char(108),
  al_char(115)..al_char(101)..al_char(116)..al_char(109)..al_char(101)..al_char(116)..al_char(97)..al_char(116)..al_char(97)..al_char(98)..al_char(108)..al_char(101),
}
local T_ENVBASE = {}
local T_ENVI = T_ONE
while T_ENVI <= #T_ENVKEYS do
  T_ENVBASE[T_ENVI] = T_ENV[T_ENVKEYS[T_ENVI]]
  T_ENVI = T_ENVI + T_ONE
end
local function vm_envcheck()
  local i = T_ONE
  while i <= #T_ENVKEYS do
    if T_ENV[T_ENVKEYS[i]] ~= T_ENVBASE[i] then return false end
    i = i + T_ONE
  end
  return true
end
__ENVPROBE__ = 0
-- An isolated fake environment acts as a metamethod canary; it is never passed
-- to payload code and never reads or writes real globals. It can catch simple
-- substitutions but cannot establish that the host is trustworthy.
local T_FAKEKEY, T_FAKETOKEN = {}, {}
local T_FAKEHITS = T_ZERO
local T_FAKEENV = al_setmeta({}, {[al_index] = function(_, key)
  if key == T_FAKEKEY then T_FAKEHITS = T_FAKEHITS + T_ONE return T_FAKETOKEN end
  return nil
end})
local function vm_fakecheck()
  local before = T_FAKEHITS
  return T_FAKEENV[T_FAKEKEY] == T_FAKETOKEN and T_FAKEHITS == before + T_ONE
end
local T_SHADOW = {}
local T_SHADOWNIL = {}
local function vm_gset(k, v)
  -- A nil assignment must shadow the host value instead of falling through to
  -- it on the next read. The marker is private and never returned to payloads.
  T_SHADOW[k] = v == nil and T_SHADOWNIL or v
end
local function vm_gget(k)
  if not vm_envcheck() then vm_fail() end
  local v = T_SHADOW[k]
  if v == T_SHADOWNIL then return nil end
  if v == nil then v = T_ENV[k] end
  return v
end

local vm_invoke

local function vm_box(v)
  return {[T_CELL] = v}
end

local function vm_closure(proto, ups)
  return function(...)
    return vm_invoke(proto, ups, ...)
  end
end

local function vm_packn(...)
  local t = {...}
  t[T_ZERO] = al_select("#", ...)
  return t
end

local function vm_nextfn(t, k)
  return al_next(t, k)
end

local function vm_perm(code, n)
  local digits = {}
  local c = code
  local i = n
  while i >= T_ONE do
    local radix = n - i + T_ONE
    digits[i] = c % radix
    c = (c - digits[i]) / radix
    i = i - T_ONE
  end
  local out, used = {}, {}
  i = T_ONE
  while i <= n do
    local want = digits[i] + T_ONE
    local seen, pick = T_ZERO, T_ZERO
    local j = T_ZERO
    while j < n do
      j = j + T_ONE
      if used[j] ~= true then
        seen = seen + T_ONE
        if seen == want then pick = j end
      end
    end
    used[pick] = true
    out[i] = pick - T_ONE
    i = i + T_ONE
  end
  return out
end

-- A build carries four 256-slot rows. Each function header selects one row.
-- Emitted slots map to tagged handlers or aliases. Other slots contain
-- tagged non-emitted numbers; zero is reserved for a missing entry.
-- The build sends rows as a single flat list in row-major order. Reconstruct
-- them once here so a function can keep its selected row when its code loads.
-- Both entries and consistency tags are visible to the executing interpreter.
__OP_TABLES__ = 0

local T_OPT = {}
do
  -- The first slot byte is zero; the matching value is at Lua row index one.
  -- Keep the numeric values in the same order as the encoder's flat list.
  local flat, count, slots = __V9930__, __V9931__, __V9932__
  local t = T_ONE
  while t <= count do
    local row = {}
    local c = T_ONE
    local base = (t - T_ONE) * slots
    while c <= slots do
      row[c] = flat[base + c] or T_ZERO
      c = c + T_ONE
    end
    row[slots + T_ONE] = t - T_ONE
    T_OPT[t] = row
    t = t + T_ONE
  end
end

local vm_load

local function vm_image(img)
  local pos = T_ONE
  local imageLen = #img
  local function need(n)
    if n < T_ZERO or pos < T_ONE or n > imageLen - pos + T_ONE then vm_fail() end
  end
  local u8 = function()
    need(T_ONE)
    local v = al_byte(img, pos)
    pos = pos + T_ONE
    return v
  end
  local u16 = function()
    need(T_TWO)
    local lo, hi = al_byte(img, pos, pos + T_ONE)
    pos = pos + T_TWO
    return lo + hi * T_B8
  end
  local u32 = function()
    need(T_FOUR)
    local a, b, c, d = al_byte(img, pos, pos + T_THREE)
    pos = pos + T_FOUR
    return a + b * T_B8 + c * T_B16 + d * T_B24
  end

  local forder = vm_perm(T_PERM1, 7)
  local torder = vm_perm(T_PERM2, 5)
  local ttype = {}
  local t = T_ONE
  while t <= 5 do
    ttype[torder[t] + T_ONE] = t
    t = t + T_ONE
  end

  local total = u16()
  -- Every prototype needs at least a header and forge stream; reject impossible
  -- counts before allocating a table controlled by an untrusted image.
  if total < T_ONE or total > al_floor((imageLen - T_TWO) / 11) then vm_fail() end
  local protos = {}
  local i = T_ONE
  while i <= total do
    protos[i] = {}
    i = i + T_ONE
  end

  i = T_ONE
  while i <= total do
    local pr = protos[i]
    local field = {}
    local h = T_ONE
    while h <= 7 do
      local f = forder[h] + T_ONE
      if f <= T_FOUR then
        field[f] = u8()
      else
        field[f] = u16()
      end
      h = h + T_ONE
    end
    pr[T_NP] = field[T_ONE]
    pr[T_VA] = field[T_TWO]
    local nup = field[T_THREE]
    local ncode = field[T_ONE + T_FOUR]
    local nk = field[T_TWO + T_FOUR]
    local nchild = field[T_THREE + T_FOUR]

    local codePos = pos
    -- The code region is a stack program now: skip it by its own token count
    -- (second token), not by the register word count in the header.
    pos = codePos
    local head0 = u32()
    local ntok = u32()
    if head0 % 256 ~= __FORGE_HEAD__ or al_floor(head0 / 256) ~= ncode or ntok < T_THREE then vm_fail() end
    -- Two words have already been read; include the trailing integrity stamp.
    need((ntok - T_TWO) * T_FOUR + T_FOUR)
    pos = codePos + ntok * T_FOUR + T_FOUR

    local kdesc = {}
    local j = T_ONE
    while j <= nk do
      local kind = ttype[u8()]
      if kind == nil then vm_fail() end
      local rec = {kind, pos, T_ZERO}
      if kind == T_NUM or kind == T_TAGSTR then
        -- numbers keep a 16-bit text length (they are short); strings carry 32
        -- bits, because a real payload literal can be hundreds of kilobytes
        local len = (kind == T_NUM) and u16() or u32()
        rec[T_TWO] = pos
        rec[T_THREE] = len
        need(len)
        pos = pos + len
      end
      kdesc[j] = rec
      j = j + T_ONE
    end

    local uvPos = pos
    need((nup + nchild) * T_TWO)
    pos = uvPos + nup * T_TWO
    local childPos = pos
    pos = childPos + nchild * T_TWO

    local keep = pos
    pos = uvPos
    local ups = {}
    j = T_ONE
    while j <= nup do
      local kind, idx = u8(), u8()
      if kind < T_ONE or kind > T_FOUR then vm_fail() end
      ups[j] = {kind, idx}
      j = j + T_ONE
    end
    pr[T_UV] = ups

    pos = childPos
    local kids = {}
    j = T_ONE
    while j <= nchild do
      local child = u16() + T_ONE
      if child > total then vm_fail() end
      kids[j] = child
      j = j + T_ONE
    end
    pr[T_CHILD] = kids
    pos = keep

    -- Header field four is this function's opcode-table index; the fields are
    -- permuted on the wire, so it is read by its logical number.
    local tsel = field[T_FOUR]
    if __V9931__ > T_ZERO and (al_type(tsel) ~= al_type(T_ZERO) or tsel >= __V9931__) then vm_fail() end
    pr[T_DESC] = {codePos, ncode, T_ONE + (T_SBOX_CODE[(i * 37) % 256 + T_ONE] % 255), kdesc, nk, i, T_OPT[tsel + T_ONE], tsel}
    i = i + T_ONE
  end

  if pos ~= imageLen + T_ONE then vm_fail() end
  i = T_ONE
  while i <= total do
    local kids = protos[i][T_CHILD]
    local j = T_ONE
    while j <= #kids do
      kids[j] = protos[kids[j]]
      j = j + T_ONE
    end
    i = i + T_ONE
  end

  -- Layer 3: run the stack program that rebuilds the sealed word table. Every
  -- token is four bytes, so `pos` walks it exactly like the flat region it
  -- replaced; the words themselves are never stored in the file.
  local vm_forge = function(expectedWords)
    local head = u32()
    local nwords = (head - head % 256) / 256
    local ntok = u32()
    local phead = u32()
    local npair = (phead - phead % 256) / 256
    if head % 256 ~= __FORGE_HEAD__ or phead % 256 ~= __FORGE_PAIRS__ or
       nwords ~= expectedWords or ntok < 3 or npair < T_ONE or npair > 255 or
       3 + npair * T_TWO > ntok then return nil, ntok end
    local used = 3 + npair * T_TWO
    local pairs = {}
    local i = T_ONE
    while i <= npair do
      local mult, add = u32(), u32()
      if mult < T_ONE or mult >= 2097152 or mult % T_TWO ~= T_ONE then return nil, ntok end
      pairs[i] = {mult, add}
      i = i + T_ONE
    end
    local st = {}
    local sp = T_ZERO
    local phase, steps = T_ZERO, T_ZERO
    local code = {}
    local got = T_ZERO
    while got < nwords do
      if used >= ntok then return nil, ntok end
      local tok = u32()
      used = used + T_ONE
      local op = tok % 256
      local val = (tok - op) / 256
      if op == __FORGE_LIT__ then
        if sp ~= T_ZERO or phase ~= T_ZERO then return nil, ntok end
        sp = sp + T_ONE
        st[sp] = val
        phase = T_ONE
      elseif op == __FORGE_LIT_HI__ then
        if sp ~= T_ONE or phase ~= T_ONE or val > 255 then return nil, ntok end
        st[sp] = st[sp] + val * 16777216
        phase = T_TWO
      elseif op == __FORGE_MAD__ then
        local pr = pairs[val + T_ONE]
        if sp ~= T_ONE or phase ~= T_TWO or pr == nil then return nil, ntok end
        steps = steps + T_ONE
        if steps > 8 then return nil, ntok end
        local v = st[sp]
        local ah = (v - v % 65536) / 65536
        st[sp] = ((ah * pr[T_ONE]) % 4294967296 * 65536 + (v % 65536) * pr[T_ONE] + pr[T_TWO]) % 4294967296
      elseif op == __FORGE_ADD__ then
        local ap = pairs[val + T_ONE]
        if sp ~= T_ONE or phase ~= T_TWO or ap == nil then return nil, ntok end
        steps = steps + T_ONE
        if steps > 8 then return nil, ntok end
        local add = (((got + T_ONE) * 40503 + steps * 65521 + ap[T_TWO]) % 16777216 * ap[T_ONE]) % 16777216
        st[sp] = (st[sp] + add) % 4294967296
      elseif op == __FORGE_ROTADD__ then
        local shift = val % 3
        local rp = pairs[(val - shift) / 3 + T_ONE]
        if sp ~= T_ONE or phase ~= T_TWO or rp == nil then return nil, ntok end
        steps = steps + T_ONE
        if steps > 8 then return nil, ntok end
        local power = 256 ^ (shift + T_ONE)
        local boundary = 4294967296 / power
        local v = st[sp]
        local rotated = (v % boundary) * power + (v - v % boundary) / boundary
        local add = (((got + T_ONE) * 40503 + steps * 65521 + rp[T_TWO]) % 16777216 * rp[T_ONE]) % 16777216
        st[sp] = (rotated + add) % 4294967296
      elseif op == __FORGE_ADDROT__ then
        local shift = val % 3
        local rp = pairs[(val - shift) / 3 + T_ONE]
        if sp ~= T_ONE or phase ~= T_TWO or rp == nil then return nil, ntok end
        steps = steps + T_ONE
        if steps > 8 then return nil, ntok end
        local add = (((got + T_ONE) * 40503 + steps * 65521 + rp[T_TWO]) % 16777216 * rp[T_ONE]) % 16777216
        local v = (st[sp] + add) % 4294967296
        local power = 256 ^ (shift + T_ONE)
        local boundary = 4294967296 / power
        st[sp] = (v % boundary) * power + (v - v % boundary) / boundary
      elseif op == __FORGE_SWAP__ then
        if sp ~= T_ONE or phase ~= T_TWO or val ~= T_ZERO then return nil, ntok end
        steps = steps + T_ONE
        if steps > 8 then return nil, ntok end
        local v = st[sp]
        st[sp] = (v % 65536) * 65536 + (v - v % 65536) / 65536
      elseif op == __FORGE_STORE__ then
        if sp ~= T_ONE or phase ~= T_TWO or steps < 6 or val ~= T_ZERO then return nil, ntok end
        got = got + T_ONE
        code[got] = st[sp]
        sp = sp - T_ONE
        phase, steps = T_ZERO, T_ZERO
      else
        return nil, ntok
      end
    end
    if used ~= ntok or sp ~= T_ZERO then return nil, ntok end
    return code, ntok
  end

  vm_load = function(pr)
    if pr[T_CODE] ~= nil then return end
    local d = pr[T_DESC]
    local pi = d[T_DIDX]
    local roster = d[T_DTAB]
    pr[(T_MARK + T_FOUR)] = pi
    -- A prototype's resident schedule is immutable during normal execution.
    -- Keep it with the prototype rather than rebuilding it on every call.
    local resident = al_schedfn(T_SBOX_CODE, 29, pi, 0)
    pr[(T_MARK + T_FOUR + T_TWO)] = resident
    -- A shared per-instruction epoch, including across recursive invocations.
    pr[(T_MARK + T_FOUR + T_THREE)] = {}
    local code = {}
    pos = d[T_DPOS]
    local forgebank, forgedTokens = vm_forge(d[T_DLEN])
    if forgebank == nil then
      local fallback = {al_wordenc(resident, (__BADRETURN__ + 40503 + pi * 65521) % 4294967296)}
      pr[T_CODE] = vm_shard(fallback, pi)
      pr[(T_MARK + T_FOUR + T_ONE)] = vm_tags(fallback, pi)
      pr[(T_MARK + T_FOUR + T_FOUR)] = fallback[T_ONE]
      pr[(T_MARK + T_FOUR + T_FOUR + T_ONE)] = fallback[T_ONE]
      pr[(T_MARK + T_ONE)] = T_ONE
      pr[T_MARK] = {__OP_RETURN__}
      pr[T_KONST] = {}
      pr[T_ROSTER] = roster
      return
    end
    -- The digest of the whole instruction stream, written at build time over the
    -- words as they will look here. A corrupted forge token, a corrupted word or
    -- a rewritten digest all land on the same verdict, and the verdict is reached
    -- before the first instruction runs: the proto is replaced with a single
    -- RETURN. That is deliberately not a raise - the artifact stops, the host
    -- keeps its frame, and a patcher who only wanted to read the file gets a
    -- program that does nothing.
    local stamp = u32()
    local j = T_ONE
    local chain = (T_CIPHER[4] % T_B16) * 65537 + pi
    chain = chain % 4294967296
    while j <= d[T_DLEN] do
      local sealed = forgebank[j]
      local w = (al_worddec(T_CIPHER, (sealed - chain) % 4294967296) - (j * 40503 + 12345 + pi * 65521) % 4294967296) % 4294967296
      __FLIP__ = 0
      chain = al_wordenc(T_CIPHER, (chain + w + (j * 40503 + 12345 + pi * 65521) % 4294967296) % 4294967296)
      j = j + T_ONE
    end
    local dh = al_wordenc(T_CIPHER, (T_CIPHER[4] + pi + #code * 257) % 4294967296)
    local di = T_ONE
    while di <= #code do
      local domain = (di * 40503 + 12345 + pi * 65521) % 4294967296
      dh = al_wordenc(T_CIPHER, (dh + code[di] + domain) % 4294967296)
      di = di + T_ONE
    end
    -- Keep cached instructions sealed; only the current instruction is opened
    -- by the execution loop. This does not prevent runtime instrumentation.
    if dh ~= stamp then
      local fallback = {al_wordenc(resident, (__BADRETURN__ + 40503 + pi * 65521) % 4294967296)}
      pr[T_CODE] = vm_shard(fallback, pi)
      pr[(T_MARK + T_FOUR + T_ONE)] = vm_tags(fallback, pi)
      pr[(T_MARK + T_FOUR + T_FOUR)] = fallback[T_ONE]
      pr[(T_MARK + T_FOUR + T_FOUR + T_ONE)] = fallback[T_ONE]
      pr[(T_MARK + T_ONE)] = T_ONE
      pr[T_MARK] = {__OP_RETURN__}
      pr[T_KONST] = {}
      pr[T_ROSTER] = roster
      return
    end
    -- Accumulate the same twelve stripe digests before resident encryption.
    -- The prior implementation immediately decrypted every newly sealed word
    -- to recover this exact value, needlessly running six rounds per word.
    local mark = {0,0,0,0,0,0,0,0,0,0,0,0}
    local ri = T_ONE
    while ri <= #code do
      local plain = (code[ri] + ri * 40503 + pi * 65521) % 4294967296
      local q = (ri - T_ONE) % 12 + T_ONE
      mark[q] = (mark[q] * 3 + plain) % 16777216
      code[ri] = al_wordenc(resident, plain)
      ri = ri + T_ONE
    end
    pr[T_CODE] = vm_shard(code, pi)
    pr[T_ROSTER] = roster
    pr[(T_MARK + T_FOUR + T_ONE)] = vm_tags(code, pi)
    -- Separate entry pin catches a first-word edit even if only its ordinary
    -- per-word tag is also rewritten. The pin itself is client-visible.
    pr[(T_MARK + T_FOUR + T_FOUR)] = code[T_ONE]
    local n = #code
    -- A separate end pin detects a coordinated last-word/tag edit when the
    -- final instruction is reached. It remains visible and patchable locally.
    pr[(T_MARK + T_FOUR + T_FOUR + T_ONE)] = code[n]
    pr[(T_MARK + T_ONE)] = n
    pr[T_MARK] = mark
    __GUARDPROBE__ = 0
    __WORDPROBE__ = 0

    local kd = d[T_DK]
    local ks, lazy, lnum, ltag = {}, {}, {}, {}
    j = T_ONE
    while j <= d[T_DNK] do
      local rec = kd[j]
      local kind = rec[T_ONE]
      if kind == T_NUM then
        lazy[j] = al_sub(img, rec[T_TWO], rec[T_TWO] + rec[T_THREE] - T_ONE)
        lnum[j] = T_ONE
      elseif kind == T_TRUE then
        ks[j] = true
      elseif kind == T_FALSE then
        ks[j] = false
      elseif kind == T_NIL then
        ks[j] = nil
      else
        lazy[j] = al_sub(img, rec[T_TWO], rec[T_TWO] + rec[T_THREE] - T_ONE)
      end
      if lazy[j] ~= nil then ltag[j] = vm_consttag(lazy[j], pi, j) end
      j = j + T_ONE
    end
    __CONSTPROBE__ = 0
    if al_next(lazy) ~= nil then
      al_setmeta(ks, {[al_index] = function(t, key)
        local raw = lazy[key]
        if raw == nil then return nil end
        if vm_consttag(raw, pi, key) ~= ltag[key] then vm_fail() end
        local plain = vm_plainstr(raw, pi, key)
        if lnum[key] ~= nil then plain = al_tonum(plain) t[key] = plain end
        return plain
      end})
    end
    pr[T_KONST] = ks
    -- The table itself, not its length: `ks` is filled lazily, so a count taken
    -- at load and compared later would drift on an honest run.
    pr[(T_MARK + T_THREE)] = ks
    -- A fixed synthetic string decoded through the real string cipher: if the
    -- cipher, its schedule or its state is patched to read strings out, this no
    -- longer matches what the build recorded.
    pr[(T_MARK + T_TWO)] = vm_plainstr("tp", T_ONE, T_ZERO)
  end

  return protos[T_ONE]
end

-- The string-cipher probe allocates a schedule, so it runs every fourth tick
-- instead of every tick; the code slices still run on every one.
local T_SPROBE = T_ZERO

local function vm_guard(proto, pc)
  if not vm_envcheck() or not vm_fakecheck() then return false end
  if al_recheck() ~= T_ONE then al_trap() return false end
  if T_ENV[al_typekey] ~= al_type then return false end
  local code = proto[T_CODE]
  local mark = proto[T_MARK]
  local len = proto[(T_MARK + T_ONE)]
  -- The program's length is pinned: appending words to jump somewhere else, or
  -- truncating the tail a patched branch would run, is a mismatch.
  if al_type(len) ~= al_type(T_ONE) or #code ~= T_FOUR then return false end
  local pi = proto[(T_MARK + T_FOUR)]
  local lane = T_ONE
  local offset = vm_laneoffset(pi)
  while lane <= T_FOUR do
    local first = (lane - T_ONE - offset) % T_FOUR + T_ONE
    local expected = first <= len and (al_floor((len - first) / T_FOUR) + T_ONE) or T_ZERO
    if al_type(code[lane]) ~= T_TABLE or #code[lane] ~= expected then return false end
    lane = lane + T_ONE
  end
  if len < T_ONE then return true end
  -- One slice per call, chosen by the program counter, so a patcher cannot pin
  -- the guard to a slice they have left alone: the same tick that reads this
  -- instruction moves the window.
  local k = pc % 12 + T_ONE
  local want = mark[k]
  if al_type(want) ~= al_type(T_ZERO) then return false end
  local h = T_ZERO
  local i = k
  local epochs = proto[(T_MARK + T_FOUR + T_THREE)]
  local schedule = proto[(T_MARK + T_FOUR + T_TWO)]
  while i <= len do
    local word = vm_shardget(code, i, pi)
    if al_type(word) ~= al_type(T_ZERO) then return false end
    local original = (word - (epochs[i] or T_ZERO)) % 4294967296
    local stable = al_worddec(schedule, original)
    h = (h * 3 + stable) % 16777216
    i = i + 12
  end
  if h ~= want then return false end
  -- The constant table is counted, so swapping it for one of a different size is
  -- visible even when the code is untouched.
  if proto[T_KONST] ~= proto[(T_MARK + T_THREE)] then return false end
  -- The string decoder still answers its probe. This is the check that a reader
  -- who patches the string path to dump payload strings runs into.
  T_SPROBE = T_SPROBE + T_ONE
  if T_SPROBE >= T_FOUR then
    T_SPROBE = T_ZERO
    if vm_plainstr("tp", T_ONE, T_ZERO) ~= proto[(T_MARK + T_TWO)] then return false end
  end
  return true
end

local function vm_upvals(proto, ups, reg)
  local desc = proto[T_UV]
  local out = {}
  local j = T_ONE
  while j <= #desc do
    local d = desc[j]
    local kind = d[T_ONE]
    if kind == T_ONE then
      out[j] = reg[d[T_TWO]]
    elseif kind == T_TWO then
      out[j] = ups[d[T_TWO] + T_ONE]
    elseif kind == T_THREE then

      out[j] = reg[d[T_TWO]]
    else
      out[j] = ups[d[T_TWO] + T_ONE]
    end
    j = j + T_ONE
  end
  return out
end

vm_invoke = function(proto, ups, ...)
  if not vm_envcheck() or not vm_fakecheck() then vm_fail() end
  if proto[T_CODE] == nil then vm_load(proto) end
  local code = proto[T_CODE]
  local pi = proto[(T_MARK + T_FOUR)]
  local resident = proto[(T_MARK + T_FOUR + T_TWO)]
  local konst = proto[T_KONST]
  local reg = {}
  local nargs = al_select("#", ...)
  local i = T_ONE
  while i <= nargs do
    reg[i] = al_select(i, ...)
    i = i + T_ONE
  end

  local vargs = nil
  local nvargs = T_ZERO
  if proto[T_VA] ~= T_ZERO then
    vargs = {}
    local n = T_ZERO
    i = proto[T_NP] + T_ONE
    while i <= nargs do
      n = n + T_ONE
      vargs[n] = al_select(i, ...)
      i = i + T_ONE
    end
    nvargs = n
  end

  local shardOffset = vm_laneoffset(pi)
  local tags = proto[(T_MARK + T_FOUR + T_ONE)]
  local epochs = proto[(T_MARK + T_FOUR + T_THREE)]
  local tailPin = proto[(T_MARK + T_FOUR + T_FOUR + T_ONE)]
  local tailIndex = proto[(T_MARK + T_ONE)]
  if al_type(tailPin) ~= al_type(T_ZERO) or al_type(tailIndex) ~= al_type(T_ONE) or tailIndex < T_ONE then vm_fail() end
  local roster = proto[T_ROSTER]
  -- Retain the header-selected row separately from its runtime table. This
  -- catches isolated whole-row substitution; both values remain patchable.
  local rosterSelector = proto[T_DESC][T_DSEL]
  local tailWord = vm_shardget(code, tailIndex, pi)
  if al_type(tailWord) ~= al_type(T_ZERO) or (tailWord - (epochs[tailIndex] or T_ZERO)) % 4294967296 ~= tailPin then vm_fail() end
  local pc = T_ONE
  local top = T_ZERO
  local tick = T_TICK
  local st = T_ST

  while true do
    local lane = code[(pc - T_ONE + shardOffset) % T_FOUR + T_ONE]
    local row = al_floor((pc - T_ONE) / T_FOUR) + T_ONE
    local sealed = lane[row]
    local epoch = epochs[pc] or T_ZERO
    __REPLAYPROBE__ = 0
    if T_FAILED or al_type(sealed) ~= al_type(T_ZERO) or vm_wordtag(sealed, pc, pi, epoch) ~= tags[pc] then
      vm_fail()
    end
    local original = (sealed - epoch) % 4294967296
    if pc == T_ONE and original ~= proto[(T_MARK + T_FOUR + T_FOUR)] then vm_fail() end
    if pc == proto[(T_MARK + T_ONE)] and original ~= proto[(T_MARK + T_FOUR + T_FOUR + T_ONE)] then vm_fail() end
    local stable = al_worddec(resident, original)
    local ins = (stable - pc * 40503 - pi * 65521) % 4294967296
    -- Re-seal before dispatch; no yields occur between reading and updating the
    -- shared state, so nested calls and resumed coroutines see the latest epoch.
    -- Offset the encrypted word itself: one cipher decryption per dispatch rather
    -- than decrypting and encrypting again. This remains a local anti-replay
    -- check, not protection against a coordinated patch to the epoch and verifier.
    local nextEpoch = (epoch + T_ONE + (T_SBOX_CODE[(pc + pi) % 256 + T_ONE] % 251)) % 4294967296
    local nextSealed = (original + nextEpoch) % 4294967296
    lane[row] = nextSealed
    epochs[pc] = nextEpoch
    tags[pc] = vm_wordtag(nextSealed, pc, pi, nextEpoch)
    pc = pc + T_ONE
    tick = tick - T_ONE
    if tick <= T_ZERO then
      tick = T_TICK
      if not vm_guard(proto, pc) then
        -- Stop before the already-decoded instruction can dispatch. An error
        -- cannot be neutralized just by replacing the optional trap handler.
        proto[T_KONST] = {}
        proto[T_MARK] = {}
        vm_fail()
      end
    end

    -- Two machines, one loop. The stack machine below takes the instruction word
    -- apart on a two-slot value stack - push the word, take it apart field by
    -- field, the remainder lands in the top slot - and the register machine is
    -- what acts on the result. Neither is a separate pass, so there is no "the
    -- interpreter" for a reader to jump to: the operands of every register opcode
    -- are produced by the stack in the same iteration that consumes them.
    __FIELDS__ = 0

    if o == __OP_BOXGET__ then
      reg[a] = reg[b][T_CELL]
    elseif o == __OP_LOADK__ then
      reg[a] = konst[ds + T_ONE]
    elseif o == __OP_MOVE__ then
      reg[a] = reg[b]
    elseif o == __OP_BOXSET__ then
      reg[a][T_CELL] = reg[b]
    elseif o == __OP_BOX__ then
      reg[a] = vm_box(reg[a])
    elseif o == __OP_ADD__ then
      reg[a] = reg[b] + reg[c]
    elseif o == __OP_SUB__ then
      reg[a] = reg[b] - reg[c]
    elseif o == __OP_MUL__ then
      reg[a] = reg[b] * reg[c]
    elseif o == __OP_DIV__ then
      reg[a] = reg[b] / reg[c]
    elseif o == __OP_MOD__ then
      reg[a] = reg[b] % reg[c]
    elseif o == __OP_GETTABLE__ then
      reg[a] = reg[b][reg[c]]
    elseif o == __OP_SETTABLE__ then
      reg[a][reg[b]] = reg[c]
    elseif o == __OP_FORLOOP__ then
      local step = reg[a + T_TWO]
      local idx = reg[a] + step
      local limit = reg[a + T_ONE]
      local go = false
      if step > T_ZERO then
        if idx <= limit then
          go = true
        end
      elseif idx >= limit then
        go = true
      end
      if go then
        reg[a] = idx
        reg[a + T_THREE] = idx
        pc = pc + ds
      end
    elseif o == __OP_GETUPVAL__ then
      reg[a] = ups[b + T_ONE][T_CELL]
    elseif o == __OP_GETUPVALV__ then
      reg[a] = ups[b + T_ONE]
    elseif o == __OP_SETUPVAL__ then
      ups[b + T_ONE][T_CELL] = reg[a]
    elseif o == __OP_CALL__ then
      local na = b - T_ONE
      if b == T_ZERO then
        na = top - a - T_ONE
      end

      if c == T_TWO and na <= T_THREE then
        if na == T_ONE then
          reg[a] = reg[a](reg[a + T_ONE])
        elseif na == T_TWO then
          reg[a] = reg[a](reg[a + T_ONE], reg[a + T_TWO])
        elseif na == T_THREE then
          reg[a] = reg[a](reg[a + T_ONE], reg[a + T_TWO], reg[a + T_THREE])
        else
          reg[a] = reg[a]()
        end
      else
        local args = {}
        local j = T_ONE
        while j <= na do
          args[j] = reg[a + j]
          j = j + T_ONE
        end
        local res = vm_packn(reg[a](al_unpack(args, T_ONE, na)))
        local m = res[T_ZERO]
        if c == T_ZERO then
          top = a + m
          j = T_ONE
          while j <= m do
            reg[a + j - T_ONE] = res[j]
            j = j + T_ONE
          end

          j = m
          while j <= na do
            reg[a + j] = nil
            j = j + T_ONE
          end
        else
          local want = c - T_ONE
          j = T_ONE
          while j <= want do
            reg[a + j - T_ONE] = res[j]
            j = j + T_ONE
          end
        end
      end
    elseif o == __OP_TESTSET__ then
      local v = reg[b]
      local truth = T_ONE
      if v == nil or v == false then
        truth = T_ZERO
      end
      if truth == c then
        reg[a] = v
      else
        pc = pc + T_ONE
      end
    elseif o == __OP_TEST__ then
      local f = T_ZERO
      if reg[a] == nil or reg[a] == false then
        f = T_ONE
      end
      if f == c then
        pc = pc + T_ONE
      end
    elseif o == __OP_LOADBOOL__ then
      if b == T_ZERO then
        reg[a] = false
      else
        reg[a] = true
      end
      if c ~= T_ZERO then
        pc = pc + T_ONE
      end
    elseif o == __OP_JMP__ then
      pc = pc + ds
    elseif o == __OP_RETURN__ then
      if b == T_ZERO then
        return al_unpack(reg, a, top - T_ONE)
      end
      if b == T_ONE then
        return
      end
      return al_unpack(reg, a, a + b - T_TWO)
    elseif o == __OP_EQ__ then
      local ok = T_ZERO
      if reg[b] == reg[c] then
        ok = T_ONE
      end
      if ok ~= a then
        pc = pc + T_ONE
      end
    elseif o == __OP_NE__ then
      local ok = T_ZERO
      if reg[b] ~= reg[c] then
        ok = T_ONE
      end
      if ok ~= a then
        pc = pc + T_ONE
      end
    elseif o == __OP_LT__ then
      local ok = T_ZERO
      if reg[b] < reg[c] then
        ok = T_ONE
      end
      if ok ~= a then
        pc = pc + T_ONE
      end
    elseif o == __OP_LE__ then
      local ok = T_ZERO
      if reg[b] <= reg[c] then
        ok = T_ONE
      end
      if ok ~= a then
        pc = pc + T_ONE
      end
    elseif o == __OP_GT__ then
      local ok = T_ZERO
      if reg[b] > reg[c] then
        ok = T_ONE
      end
      if ok ~= a then
        pc = pc + T_ONE
      end
    elseif o == __OP_GE__ then
      local ok = T_ZERO
      if reg[b] >= reg[c] then
        ok = T_ONE
      end
      if ok ~= a then
        pc = pc + T_ONE
      end
    elseif o == __OP_CONCAT__ then

      reg[a] = reg[b] .. reg[c]
    elseif o == __OP_UNM__ then
      reg[a] = -reg[b]
    elseif o == __OP_NOT__ then
      if reg[b] == nil or reg[b] == false then
        reg[a] = true
      else
        reg[a] = false
      end
    elseif o == __OP_LEN__ then
      reg[a] = #reg[b]
    elseif o == __OP_POW__ then
      reg[a] = reg[b] ^ reg[c]
    elseif o == __OP_NEWTABLE__ then
      reg[a] = {}
    elseif o == __OP_SETLIST__ then
      local tbl = reg[a]
      local n = b
      if n == T_ZERO then
        n = top - a - T_ONE
      end
      local j = T_ONE
      while j <= n do
        tbl[c + j] = reg[a + j]
        j = j + T_ONE
      end

    elseif o == __OP_SETLISTX__ then
      local tbl = reg[a]
      local n = top - a - T_ONE
      local j = T_ONE
      while j <= n do
        tbl[ds + j] = reg[a + j]
        j = j + T_ONE
      end

    elseif o == __OP_SELF__ then
      local obj = reg[b]
      local key = reg[c]
      reg[a + T_ONE] = obj
      reg[a] = obj[key]
    elseif o == __OP_LOADNIL__ then
      local j = a
      while j <= a + ds do
        reg[j] = nil
        j = j + T_ONE
      end
    elseif o == __OP_CLOSURE__ then
      local kid = proto[T_CHILD][ds + T_ONE]
      reg[a] = vm_closure(kid, vm_upvals(kid, ups, reg))
    elseif o == __OP_VARARG__ then
      if b == T_ZERO then
        local j = T_ONE
        while j <= nvargs do
          reg[a + j - T_ONE] = vargs[j]
          j = j + T_ONE
        end
        top = a + nvargs
      else
        local want = b - T_ONE
        local j = T_ONE
        while j <= want do
          reg[a + j - T_ONE] = vargs[j]
          j = j + T_ONE
        end
      end
    elseif o == __OP_GETGLOBAL__ then
      reg[a] = vm_gget(konst[ds + T_ONE])
    elseif o == __OP_SETGLOBAL__ then
      vm_gset(konst[ds + T_ONE], reg[a])
    elseif o == __OP_TAILCALL__ then
      local na = b - T_ONE
      if b == T_ZERO then
        na = top - a - T_ONE
      end
      local args = {}
      local j = T_ONE
      while j <= na do
        args[j] = reg[a + j]
        j = j + T_ONE
      end
      return reg[a](al_unpack(args, T_ONE, na))
    elseif o == __OP_FORPREP__ then
      local init = reg[a]
      local limit = reg[a + T_ONE]
      local step = reg[a + T_TWO]
      local skip = false
      if step > T_ZERO then
        if init > limit then
          skip = true
        end
      elseif init < limit then
        skip = true
      end
      if skip then
        pc = pc + ds
      else
        reg[a] = init
        reg[a + T_THREE] = init
      end
    elseif o == __OP_TFORPREP__ then
      pc = pc + ds
    elseif o == __OP_TFORCALL__ then
      local it = reg[a]
      local res
      if al_type(it) == T_TABLE then
        res = {al_next(it, reg[a + T_TWO])}
      else
        res = {it(reg[a + T_ONE], reg[a + T_TWO])}
      end
      local j = T_ONE
      while j <= b do
        reg[a + T_TWO + j] = vm_box(res[j])
        j = j + T_ONE
      end

    elseif o == __OP_GETTABLEC__ then
      reg[a] = reg[b][konst[c + T_ONE]]

    elseif o == __OP_SETTABLEC__ then
      reg[a][konst[c + T_ONE]] = reg[b]

    elseif o == __OP_ADDK__ then
      reg[a] = reg[b] + konst[c + T_ONE]

    elseif o == __OP_SUBK__ then
      reg[a] = reg[b] - konst[c + T_ONE]

    elseif o == __OP_MULK__ then
      reg[a] = reg[b] * konst[c + T_ONE]

    elseif o == __OP_DIVK__ then
      reg[a] = reg[b] / konst[c + T_ONE]

    elseif o == __OP_MODK__ then
      reg[a] = reg[b] % konst[c + T_ONE]
    elseif o == __OP_TFORLOOP__ then
      local v = reg[a + T_THREE][T_CELL]
      if v ~= nil then
        reg[a + T_TWO] = v
        pc = pc + ds
      end    else
      vm_fail()
    end
  end
end

local function vm_run(img)
  local root = vm_image(img)
  return function(...)
    return vm_invoke(root, {}, ...)
  end
end
