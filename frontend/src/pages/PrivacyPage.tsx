import { Link } from 'react-router-dom'
import { PageLayout } from '@/components/layout/PageLayout'

export default function PrivacyPage() {
  return (
    <PageLayout>
      <div className="mx-auto max-w-3xl py-8">
        <h1 className="mb-2 text-2xl font-bold text-neutral-900">Политика конфиденциальности</h1>
        <p className="mb-8 text-sm text-neutral-500">Редакция от 12.05.2026</p>

        <div className="prose prose-neutral max-w-none space-y-6 text-sm leading-relaxed text-neutral-700">

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">1. Общие положения</h2>
            <p>
              Настоящая Политика конфиденциальности (далее — «Политика») определяет порядок обработки
              персональных данных пользователей сервиса «Биржа билетов» (далее — «Платформа», «Оператор»).
              Политика разработана в соответствии с требованиями Федерального закона № 152-ФЗ
              «О персональных данных».
            </p>
            <p className="mt-2">
              Оператор: ООО «Биржа билетов», Россия. Контакт для запросов по ПД: privacy@birzha-biletov.ru
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">2. Реестр обрабатываемых данных</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100">
                    <th className="border border-neutral-200 px-3 py-2 text-left">Категория</th>
                    <th className="border border-neutral-200 px-3 py-2 text-left">Данные</th>
                    <th className="border border-neutral-200 px-3 py-2 text-left">Цель</th>
                    <th className="border border-neutral-200 px-3 py-2 text-left">Срок хранения</th>
                    <th className="border border-neutral-200 px-3 py-2 text-left">Основание</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-neutral-200 px-3 py-2">Идентификация</td>
                    <td className="border border-neutral-200 px-3 py-2">Телефон, email, ФИО</td>
                    <td className="border border-neutral-200 px-3 py-2">Регистрация, уведомления</td>
                    <td className="border border-neutral-200 px-3 py-2">До удаления аккаунта</td>
                    <td className="border border-neutral-200 px-3 py-2">Согласие (ст. 9 152-ФЗ)</td>
                  </tr>
                  <tr className="bg-neutral-50">
                    <td className="border border-neutral-200 px-3 py-2">Финансовые</td>
                    <td className="border border-neutral-200 px-3 py-2">Реквизиты для выплат (токен)</td>
                    <td className="border border-neutral-200 px-3 py-2">Выплаты продавцам</td>
                    <td className="border border-neutral-200 px-3 py-2">До отвязки реквизитов</td>
                    <td className="border border-neutral-200 px-3 py-2">Исполнение договора</td>
                  </tr>
                  <tr>
                    <td className="border border-neutral-200 px-3 py-2">Паспортные</td>
                    <td className="border border-neutral-200 px-3 py-2">Серия и номер (AES-256)</td>
                    <td className="border border-neutral-200 px-3 py-2">KYC продавца, выплаты</td>
                    <td className="border border-neutral-200 px-3 py-2">5 лет после последней сделки</td>
                    <td className="border border-neutral-200 px-3 py-2">Согласие + закон</td>
                  </tr>
                  <tr className="bg-neutral-50">
                    <td className="border border-neutral-200 px-3 py-2">Технические</td>
                    <td className="border border-neutral-200 px-3 py-2">IP-адрес, user-agent</td>
                    <td className="border border-neutral-200 px-3 py-2">Антифрод, доставка файлов</td>
                    <td className="border border-neutral-200 px-3 py-2">13 месяцев</td>
                    <td className="border border-neutral-200 px-3 py-2">Законный интерес</td>
                  </tr>
                  <tr>
                    <td className="border border-neutral-200 px-3 py-2">Транзакционные</td>
                    <td className="border border-neutral-200 px-3 py-2">Суммы, даты, файлы билетов</td>
                    <td className="border border-neutral-200 px-3 py-2">Исполнение договора, арбитраж</td>
                    <td className="border border-neutral-200 px-3 py-2">13 месяцев после события</td>
                    <td className="border border-neutral-200 px-3 py-2">Договор</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">3. Технические меры защиты</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Все серверы расположены в регионе <strong>ru-central1</strong> (Yandex Cloud, Россия)</li>
              <li>Паспортные данные хранятся в зашифрованном виде (AES-256), ключ в Yandex Lockbox</li>
              <li>Передача данных только по HTTPS (TLS 1.2+), HSTS включён</li>
              <li>Резервные копии базы данных шифруются at-rest</li>
              <li>Журналы не содержат паспортных данных и реквизитов карт</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">4. Права субъекта персональных данных</h2>
            <p>В соответствии со ст. 14–17 152-ФЗ вы вправе:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>Доступ:</strong> запросить выгрузку ваших данных в разделе «Настройки аккаунта» → «Скачать мои данные»</li>
              <li><strong>Исправление:</strong> обновить данные через личный кабинет или обратиться на privacy@birzha-biletov.ru</li>
              <li><strong>Удаление:</strong> удалить аккаунт в разделе «Настройки» → «Удалить аккаунт» (данные анонимизируются, транзакции сохраняются для бухгалтерии)</li>
              <li><strong>Отзыв согласия:</strong> направить запрос на privacy@birzha-biletov.ru; отзыв согласия влечёт невозможность использования Платформы</li>
              <li><strong>Жалоба:</strong> вы вправе обратиться в Роскомнадзор (rkn.gov.ru)</li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">5. Передача данных третьим лицам</h2>
            <p>Оператор передаёт данные только:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>ЮKassa (Яндекс Пэй)</strong> — для проведения платежей (данные карты не хранятся на Платформе)</li>
              <li><strong>SMSC.ru</strong> — для доставки SMS с OTP-кодами (передаётся только номер телефона)</li>
              <li><strong>Unisender</strong> — для доставки email-уведомлений (передаётся только email и имя)</li>
              <li>По требованию государственных органов в соответствии с законодательством РФ</li>
            </ul>
            <p className="mt-2">Данные не передаются за пределы России и не используются в рекламных целях.</p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">6. Cookies</h2>
            <p>
              Платформа использует сессионные cookie только для авторизации (HTTP-only, Secure).
              Аналитические данные собираются через Яндекс Метрику — данные хранятся на серверах Яндекса в России.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">7. Изменения Политики</h2>
            <p>
              Оператор вправе обновлять Политику. Существенные изменения сопровождаются уведомлением
              на email или SMS. Продолжение использования Платформы после изменений означает согласие
              с новой редакцией.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold text-neutral-900">8. Контакты</h2>
            <p>
              По вопросам обработки персональных данных: <strong>privacy@birzha-biletov.ru</strong><br />
              Срок ответа на запросы: 30 дней (ст. 20 152-ФЗ).
            </p>
          </section>
        </div>

        <div className="mt-8 border-t border-neutral-200 pt-6 text-sm text-neutral-500">
          <Link to="/terms" className="text-primary hover:underline">Пользовательское соглашение</Link>
          {' · '}
          <Link to="/" className="text-primary hover:underline">На главную</Link>
        </div>
      </div>
    </PageLayout>
  )
}
