-- Assignment destinations, side effects, multiple results and captured locals.
local trace = ""
local function record(s, value)
    trace = trace .. s
    return value
end
local first, second = {}, {}
local slots = {first, second}
local index = 1
index, slots[index][record("k", "value")] = 2, record("r", 17)
print("old destination", index, first.value, second.value, trace)

local old = {x = 1}
local previous = old
old, old.x = {}, 9
print("old table", previous.x, old.x)

local function many()
    trace = trace .. "m"
    return 4, nil, 6
end
local a, b, c, d = 3, many()
print("multiple", a, b, c, d, trace)
a, b, c = many(), 8, 9
print("nonfinal", a, b, c, trace)

local captured = 2
local function get() return captured end
captured, first.value = 5, captured
print("capture", captured, get(), first.value)

local seen = ""
local proxy = setmetatable({}, {
    __newindex = function(_, key, value)
        seen = seen .. key .. ":" .. tostring(value) .. ";"
    end,
})
proxy.a, proxy.b = 11, 12
print("metamethod", seen)
