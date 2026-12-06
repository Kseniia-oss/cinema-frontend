import { readFile, writeFile } from 'node:fs/promises'

async function main() {
  const file = process.argv[2]
  if (!file) throw new Error('Укажи шлях до збереженого swagger.json.')
  const spec = JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''))
  if (!spec.openapi || !spec.paths) throw new Error('Потрібен файл OpenAPI зі Swagger.')
  const paths = {}
  const resolve = s => s?.$ref ? spec.components?.schemas?.[s.$ref.split('/').pop()] : s
  for (const [p, methods] of Object.entries(spec.paths)) {
    if (!/^\/api\/(?:favou?rites?|support(?:tickets?)?|tickets?)(?:\/|$)/i.test(p)) continue
    paths[p] = {}
    for (const method of ['get','post','delete']) {
      const op=methods[method]
      if (!op) continue
      const raw=resolve(op.requestBody?.content?.['application/json']?.schema)
      const parameters=[...(methods.parameters ?? []), ...(op.parameters ?? [])].map(({name,in:location,required})=>({name,in:location,required:Boolean(required)}))
      paths[p][method]={parameters}
      if (raw) paths[p][method].requestBody={content:{'application/json':{schema:{type:'object',properties:Object.fromEntries(Object.keys(raw.properties??{}).map(k=>[k,{}])),required:raw.required??[]}}}}
    }
  }
  if (!Object.keys(paths).length) throw new Error('У цьому Swagger немає розділів обраного або підтримки. Наявний файл залишено без змін.')
  await writeFile(new URL('../src/api/contract-snapshot.json',import.meta.url),JSON.stringify({paths},null,2)+'\n')
  console.log('Збережено опис маршрутів: ' + Object.keys(paths).length + '. Перезбери frontend.')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
