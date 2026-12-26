// Adobe runs host.jsx, and in some projects the expressions too, in an engine from 1999 that reads a few things differently from every other one.
// The stand-ins cannot show that, so this looks for them in the text. Needs node --expose-internals, for the parser inside Node.
const { parse } = require('internal/deps/acorn/acorn/dist/acorn');
const RESERVED = /^(break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|false|finally|for|function|if|import|in|instanceof|new|null|return|super|switch|this|throw|true|try|typeof|var|void|while|with)$/;
module.exports = src => {
  const bad = [], say = (why, n) => bad.push(`line ${n.loc.start.line}, ${why}: ${src.slice(n.start, n.start + 110)}`);
  (function walk(n, inSwitch) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'ConditionalExpression' && [n.test, n.consequent, n.alternate].some(x => x.type === 'ConditionalExpression')) say('put the second ?: in brackets', n);
    if (n.type === 'LogicalExpression' && n.operator === '||' && n.right.type === 'LogicalExpression') say('put the && after || in brackets', n);
    if (n.type === 'LogicalExpression' && n.right.type === 'Literal' && n.right.value === null) say('null after && or || is lost', n);
    if (n.type === 'ContinueStatement' && inSwitch) say('continue does not work inside switch', n);
    if (n.type === 'MemberExpression' && !n.computed && RESERVED.test(n.property.name) || n.type === 'Property' && RESERVED.test(n.key.name)) say('reserved word as a name', n);
    if (/^(For|ForIn|While|DoWhile)Statement$|^Function/.test(n.type)) inSwitch = false; else if (n.type === 'SwitchStatement') inSwitch = true;
    for (const k in n) if (k !== 'loc') [].concat(n[k]).forEach(x => x && typeof x === 'object' && walk(x, inSwitch));
  })(parse(src, { ecmaVersion: 3, allowReserved: false, locations: true, preserveParens: true }), false);
  return bad;
};
