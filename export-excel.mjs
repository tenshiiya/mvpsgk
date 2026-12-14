import XLSX from 'xlsx'
import fs from 'node:fs'

const file = 'C:\\Users\\DEMO.DESKTOP-8KL1FGU\\Downloads\\Задачи_БПЛА_CV_датасеты.xlsx'
const wb = XLSX.read(fs.readFileSync(file), { type: 'buffer', raw: false })

function table(sheet, headerRow) {
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: '', raw: false })
  const headers = rows[headerRow - 1].map(String)
  return rows.slice(headerRow).filter((r) => r.some((c) => String(c).trim())).map((r) => {
    const obj = {}
    headers.forEach((h, i) => { if (h) obj[h] = String(r[i] ?? '').trim() })
    return obj
  })
}

const out = {
  tasks: table('Задачи', 3),
  stages: table('Этапы', 3),
  requirements: table('Общие требования', 3),
  alignment: table('Сверка с ТЗ', 3),
  datasets: table('Датасеты', 3),
}

fs.writeFileSync('src/excelData.json', JSON.stringify(out, null, 2), 'utf8')
console.log('tasks', out.tasks.length, 'stages', out.stages.length, 'requirements', out.requirements.length, 'alignment', out.alignment.length, 'datasets', out.datasets.length)
console.log('task keys:', Object.keys(out.tasks[0]).join(' | '))
console.log('stage keys:', Object.keys(out.stages[0]).join(' | '))
console.log('dataset keys:', Object.keys(out.datasets[0]).join(' | '))
