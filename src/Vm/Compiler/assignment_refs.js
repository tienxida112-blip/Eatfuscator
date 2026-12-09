'use strict';
// Conservative lexical-reference analysis for assignment-conflict research.
// Unknown statements are treated as references, not as proof of independence.
function references(node, name, shadowed=false) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(n=>references(n,name,shadowed));
  if (node.type==='Identifier') return !shadowed && node.name===name;
  if (node.type==='MemberExpression') return references(node.base,name,shadowed);
  if (node.type==='TableKeyString') return references(node.value,name,shadowed);
  if (node.type==='FunctionDeclaration' || node.type==='FunctionExpression') {
    const inner=shadowed || (node.parameters||[]).some(p=>p.type==='Identifier' && p.name===name);
    return block(node.body||[],name,inner);
  }
  return Object.keys(node).some(k=>k!=='type'&&references(node[k],name,shadowed));
}
function block(body,name,shadowed,tail) {
  let s=shadowed;
  for(const n of body) {
    if(n.type==='LocalStatement') {
      if(references(n.init,name,s)) return true;
      if(n.variables.some(v=>v.name===name)) s=true;
    } else if(n.type==='FunctionDeclaration' && n.isLocal && n.identifier && n.identifier.type==='Identifier') {
      if(n.identifier.name===name) s=true;
      if(references(n,name,s)) return true;
    } else if(n.type==='DoStatement') {
      if(block(n.body,name,s)) return true;
    } else if(n.type==='IfStatement') {
      for(const c of n.clauses) if(references(c.condition,name,s)||block(c.body,name,s)) return true;
    } else if(n.type==='WhileStatement') {
      if(references(n.condition,name,s)||block(n.body,name,s)) return true;
    } else if(n.type==='ForNumericStatement') {
      if(references([n.start,n.end,n.step],name,s)||block(n.body,name,s||n.variable.name===name)) return true;
    } else if(n.type==='ForGenericStatement') {
      if(references(n.iterators,name,s)||block(n.body,name,s||n.variables.some(v=>v.name===name))) return true;
    } else if(n.type==='RepeatStatement') {
      // Locals in the repeat body are in scope for its until condition.
      if(block(n.body,name,s,n.condition)) return true;
    } else if(references(n,name,s)) return true;
  }
  return references(tail,name,s);
}
module.exports={references};
