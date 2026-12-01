// Bundles React 19 + ReactDOM client (production CJS) into one browser script exposing window.React and window.ReactDOMClient.
const fs = require('fs'), path = require('path');
const G = process.argv[2], S = process.argv[3], out = process.argv[4];
const map = {
  react: path.join(G, 'react/cjs/react.production.js'),
  'react-dom': path.join(G, 'react-dom/cjs/react-dom.production.js'),
  'react-dom/client': path.join(G, 'react-dom/cjs/react-dom-client.production.js'),
  scheduler: path.join(S, 'scheduler/cjs/scheduler.production.js'),
};
let js = '(function(){var process={env:{NODE_ENV:"production"}};var M={},C={};function require(n){if(C[n])return C[n].exports;var m={exports:{}};C[n]=m;M[n](m,m.exports,require);return m.exports;}\n';
for (const [k, f] of Object.entries(map)) js += 'M[' + JSON.stringify(k) + ']=function(module,exports,require){' + fs.readFileSync(f, 'utf8') + '\n};\n';
js += 'window.React=require("react");window.ReactDOM=require("react-dom");window.ReactDOMClient=require("react-dom/client");})();\n';
fs.writeFileSync(out, js);
console.log('bundled', (js.length / 1024).toFixed(0) + ' KB');
