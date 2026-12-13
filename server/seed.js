import { resetData } from './storage.js'

try {
  resetData()
  console.log('Учебный каталог восстановлен. Список заявок пуст.')
} catch {
  console.error('Не удалось сбросить данные. Проверьте исходный каталог и права на запись.')
  process.exitCode = 1
}
