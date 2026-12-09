"use strict";
const assert=require("assert");
const {spawnSync}=require("child_process");
const path=require("path");
const cli=path.join(__dirname,"..","cli.js");
for (const args of [
 ["--setting"], ["--setting","seed:"], ["--setting","seed:1:2"],
 ["--setting","seed:no"], ["--setting","seed:1"], ["--input","file.lua"],
 ["in.lua","out.lua","extra.lua"], ["in.lua","--setting","mode:weak"],
 ["-c"], ["-c","--no-compress"], ["in.lua","-c","print(1)"],
 ["-c","print(1)","-c","print(2)"],
]) {
 const r=spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:10000});
 assert.strictEqual(r.status,2,`${args.join(" ")}: ${r.status} ${r.stderr}`);
}
const fs=require("fs");
const os=require("os");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"eat-cli-empty-"));
try {
 const out=path.join(tmp,"empty.lua");
 const r=spawnSync(process.execPath,[cli,"-c","",out,"--no-compress","--setting","seed:1"],{encoding:"utf8",timeout:120000,cwd:tmp});
 assert.strictEqual(r.status,1,`empty inline code: ${r.status} ${r.stderr}`);
 assert.match(r.stderr,/empty input/);
 assert.ok(!fs.existsSync(out),"empty input must not create output");
 assert.ok(!fs.existsSync(path.join(tmp,"out.lua")),"unexpected default output");
} finally { fs.rmSync(tmp,{recursive:true,force:true}); }
console.log("CLI: invalid arguments rejected; empty inline code is rejected without creating output");
