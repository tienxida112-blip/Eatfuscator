"use strict";
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {spawnSync} = require("child_process");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "eat-missing-host-"));
try {
  const dir = path.join(tmp, "src", "Toolchain");
  fs.mkdirSync(dir, {recursive:true});
  fs.copyFileSync(path.join(__dirname,"../src/Toolchain/luaucli.js"),path.join(dir,"luaucli.js"));
  const code = 'const l=require(process.argv[1]);try{l.robloxShim();process.exit(2)}catch(e){if(!/Roblox test host unavailable/.test(e.message))throw e}';
  const r=spawnSync(process.execPath,["-e",code,path.join(dir,"luaucli.js")],{encoding:"utf8",timeout:10000});
  assert.strictEqual(r.status,0,r.stderr);
  const l=require("../src/Toolchain/luaucli");
  assert(l.robloxShim().length>0,"bundled host must be present");
  const bare=l.run('print("bare")',{host:"bare",timeout:10000});
  assert.strictEqual(bare.status,0,bare.stderr);
  assert.strictEqual(bare.stdout,"bare\n");
  console.log("test host: missing shim fails explicitly; bundled and bare hosts work");
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
