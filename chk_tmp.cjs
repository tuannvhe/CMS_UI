const ts=require('./node_modules/typescript');const fs=require('fs');
for(const f of process.argv.slice(2)){const r=ts.transpileModule(fs.readFileSync(f,'utf8'),{reportDiagnostics:true,fileName:f,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
console.log(f,(r.diagnostics||[]).map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')+' @'+d.start).join('; ')||'OK')}
