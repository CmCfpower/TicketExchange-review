/**
 * Buyer and seller personas for simulation agents.
 * Each persona has a phone, name, and behavioral description for Claude.
 */

export const BUYERS = [
  {
    id: 'buyer_01',
    phone: '+79161000001',
    name: 'Алексей Смирнов',
    email: 'alexey.smirnov.sim@example.com',
    description: 'Надёжный покупатель. Ищет билеты на концерты по разумной цене. Внимательно проверяет детали перед покупкой. Подтверждает получение сразу.',
  },
  {
    id: 'buyer_02',
    phone: '+79161000002',
    name: 'Мария Иванова',
    email: 'maria.ivanova.sim@example.com',
    description: 'Студентка, ищет дешёвые билеты. Сравнивает цены, покупает самое выгодное. Иногда задерживает подтверждение получения.',
  },
  {
    id: 'buyer_03',
    phone: '+79161000003',
    name: 'Дмитрий Козлов',
    email: 'dmitry.kozlov.sim@example.com',
    description: 'Требовательный покупатель. Если что-то не так — открывает претензию. Уже имел споры ранее.',
  },
  {
    id: 'buyer_04',
    phone: '+79161000004',
    name: 'Елена Новикова',
    email: 'elena.novikova.sim@example.com',
    description: 'Обычный покупатель, покупает подарок для друга. Не торопится, читает описания. Всегда подтверждает получение.',
  },
  {
    id: 'buyer_05',
    phone: '+79161000005',
    name: 'Павел Морозов',
    email: 'pavel.morozov.sim@example.com',
    description: 'Опытный перекупщик. Быстро принимает решения, покупает несколько билетов. Редко открывает споры.',
  },
]

export const SELLERS = [
  {
    id: 'seller_01',
    phone: '+79162000001',
    name: 'Ольга Петрова',
    email: 'olga.petrova.sim@example.com',
    description: 'Надёжный продавец. Быстро передаёт билеты после оплаты. Продаёт по цене немного выше номинала. Всегда честная в описании.',
    listingTitle: 'Билет на концерт Imagine Dragons',
    venue: 'Олимпийский стадион',
    city: 'Москва',
    nominalPrice: 3500,
    salePrice: 3800,
    eventDate: '2026-08-15T19:00:00',
    seatInfo: 'Сектор А, ряд 5, место 12',
  },
  {
    id: 'seller_02',
    phone: '+79162000002',
    name: 'Андрей Волков',
    email: 'andrey.volkov.sim@example.com',
    description: 'Продаёт билеты из-за занятости, не может пойти. Передаёт файлы быстро. Цена строго по номиналу.',
    listingTitle: 'Билет на спектакль МХТ им. Чехова',
    venue: 'МХТ им. Чехова',
    city: 'Москва',
    nominalPrice: 2000,
    salePrice: 2000,
    eventDate: '2026-08-20T18:30:00',
    seatInfo: 'Партер, ряд 10, место 8',
  },
  {
    id: 'seller_03',
    phone: '+79162000003',
    name: 'Татьяна Соколова',
    email: 'tatiana.sokolova.sim@example.com',
    description: 'Перекупщик. Продаёт по максимально разрешённой цене (115% от номинала). Передаёт билеты вовремя.',
    listingTitle: 'VIP билет на выставку AI Expo',
    venue: 'Экспоцентр',
    city: 'Москва',
    nominalPrice: 5000,
    salePrice: 5750,
    eventDate: '2026-09-01T10:00:00',
    seatInfo: 'VIP зона',
  },
]

export function getBuyer(id) {
  return BUYERS.find(b => b.id === id)
}

export function getSeller(id) {
  return SELLERS.find(s => s.id === id)
}
