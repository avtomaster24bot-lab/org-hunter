// Направления деятельности → теги OpenStreetMap.
// f: список фильтров Overpass; k: синонимы для автоподбора из свободного текста.
window.CATEGORIES = [
  { g: "Авто", items: [
    { id: "car_repair", n: "Автосервис / СТО", f: ['["shop"="car_repair"]', '["craft"="car_repair"]', '["amenity"="car_repair"]'], k: ["автосервис","сто","авторемонт","ремонт авто","автомастерская","шиномонтаж"] },
    { id: "tyres", n: "Шиномонтаж / шины", f: ['["shop"="tyres"]', '["service:vehicle:tyres"="yes"]'], k: ["шины","шиномонтаж","колеса","резина"] },
    { id: "car_wash", n: "Автомойка", f: ['["amenity"="car_wash"]'], k: ["автомойка","мойка"] },
    { id: "car_parts", n: "Автозапчасти", f: ['["shop"="car_parts"]'], k: ["автозапчасти","запчасти","автомагазин"] },
    { id: "car", n: "Автосалон", f: ['["shop"="car"]'], k: ["автосалон","продажа авто","дилер"] },
    { id: "fuel", n: "АЗС", f: ['["amenity"="fuel"]'], k: ["азс","заправка","бензин"] },
    { id: "driving_school", n: "Автошкола", f: ['["amenity"="driving_school"]'], k: ["автошкола"] },
    { id: "car_rental", n: "Прокат авто", f: ['["amenity"="car_rental"]'], k: ["прокат авто","аренда авто","аренда машин"] },
    { id: "motorcycle", n: "Мото", f: ['["shop"="motorcycle"]', '["shop"="motorcycle_repair"]'], k: ["мото","мотоцикл"] }
  ]},
  { g: "Еда и напитки", items: [
    { id: "cafe", n: "Кафе / кофейня", f: ['["amenity"="cafe"]'], k: ["кафе","кофейня","кофе"] },
    { id: "restaurant", n: "Ресторан", f: ['["amenity"="restaurant"]'], k: ["ресторан"] },
    { id: "fast_food", n: "Фастфуд", f: ['["amenity"="fast_food"]'], k: ["фастфуд","шаурма","донер","бургер","пицца"] },
    { id: "bar", n: "Бар / паб", f: ['["amenity"="bar"]', '["amenity"="pub"]'], k: ["бар","паб"] },
    { id: "bakery", n: "Пекарня / кондитерская", f: ['["shop"="bakery"]', '["shop"="pastry"]', '["shop"="confectionery"]'], k: ["пекарня","кондитерская","торты"] }
  ]},
  { g: "Медицина и здоровье", items: [
    { id: "dentist", n: "Стоматология", f: ['["amenity"="dentist"]', '["healthcare"="dentist"]'], k: ["стоматология","стоматолог","зубной","дантист"] },
    { id: "clinic", n: "Клиника / медцентр", f: ['["amenity"="clinic"]', '["healthcare"="clinic"]', '["amenity"="doctors"]', '["healthcare"="doctor"]'], k: ["клиника","медцентр","медицинский центр","поликлиника","врач"] },
    { id: "hospital", n: "Больница", f: ['["amenity"="hospital"]'], k: ["больница","госпиталь"] },
    { id: "pharmacy", n: "Аптека", f: ['["amenity"="pharmacy"]'], k: ["аптека"] },
    { id: "laboratory", n: "Лаборатория / анализы", f: ['["healthcare"="laboratory"]'], k: ["лаборатория","анализы"] },
    { id: "psychologist", n: "Психолог / психотерапевт", f: ['["healthcare"="psychotherapist"]', '["healthcare:speciality"~"psych"]', '["office"="psychologist"]'], k: ["психолог","психотерапевт","психиатр"] },
    { id: "optician", n: "Оптика", f: ['["shop"="optician"]'], k: ["оптика","очки"] },
    { id: "veterinary", n: "Ветклиника", f: ['["amenity"="veterinary"]'], k: ["ветклиника","ветеринар","ветеринарная"] },
    { id: "massage", n: "Массаж", f: ['["shop"="massage"]', '["healthcare"="physiotherapist"]'], k: ["массаж","физиотерапия"] }
  ]},
  { g: "Красота и спорт", items: [
    { id: "beauty", n: "Салон красоты", f: ['["shop"="beauty"]', '["shop"="cosmetics"]'], k: ["салон красоты","красота","маникюр","косметолог","ногти","бьюти"] },
    { id: "hairdresser", n: "Парикмахерская / барбершоп", f: ['["shop"="hairdresser"]'], k: ["парикмахерская","барбершоп","барбер","стрижка"] },
    { id: "fitness", n: "Фитнес / спортзал", f: ['["leisure"="fitness_centre"]', '["leisure"="sports_centre"]'], k: ["фитнес","спортзал","тренажерный","тренажёрный","качалка","спорт"] },
    { id: "sauna", n: "Сауна / баня", f: ['["leisure"="sauna"]', '["amenity"="public_bath"]'], k: ["сауна","баня"] },
    { id: "tattoo", n: "Тату-салон", f: ['["shop"="tattoo"]'], k: ["тату"] }
  ]},
  { g: "Услуги и офисы", items: [
    { id: "lawyer", n: "Юрист / адвокат", f: ['["office"="lawyer"]', '["office"="notary"]'], k: ["юрист","адвокат","юридическ","нотариус"] },
    { id: "accountant", n: "Бухгалтерия", f: ['["office"="accountant"]', '["office"="tax_advisor"]'], k: ["бухгалтер","бухгалтерия","аудит"] },
    { id: "estate_agent", n: "Агентство недвижимости", f: ['["office"="estate_agent"]'], k: ["недвижимость","риелтор","риэлтор","агентство недвижимости"] },
    { id: "it", n: "IT-компания", f: ['["office"="it"]', '["office"="company"]["company"~"it|software",i]'], k: ["it","айти","разработка","программирование","софт"] },
    { id: "company", n: "Офис компании (любой)", f: ['["office"="company"]'], k: ["компания","офис","тоо","ооо"] },
    { id: "logistics", n: "Грузоперевозки / логистика", f: ['["office"="logistics"]', '["office"="moving_company"]', '["shop"="moving_company"]', '["industrial"="logistics"]'], k: ["грузоперевозки","логистика","перевозки","доставка","переезд","карго"] },
    { id: "travel_agency", n: "Турагентство", f: ['["shop"="travel_agency"]', '["office"="travel_agent"]'], k: ["турагентство","туризм","туры"] },
    { id: "insurance", n: "Страхование", f: ['["office"="insurance"]'], k: ["страхование","страховая"] },
    { id: "bank", n: "Банк", f: ['["amenity"="bank"]'], k: ["банк"] },
    { id: "advertising", n: "Реклама / полиграфия", f: ['["office"="advertising_agency"]', '["shop"="copyshop"]', '["craft"="printer"]'], k: ["реклама","рекламное агентство","полиграфия","печать","типография"] },
    { id: "employment", n: "Кадровое агентство", f: ['["office"="employment_agency"]'], k: ["кадровое","рекрутинг","работа"] },
    { id: "laundry", n: "Химчистка / прачечная", f: ['["shop"="dry_cleaning"]', '["shop"="laundry"]'], k: ["химчистка","прачечная"] },
    { id: "repair", n: "Ремонт техники / телефонов", f: ['["craft"="electronics_repair"]', '["shop"="mobile_phone"]["repair"]', '["shop"="electronics_repair"]', '["shop"="computer"]'], k: ["ремонт телефонов","ремонт техники","ремонт компьютеров","сервисный центр"] },
    { id: "construction", n: "Строительство / ремонт", f: ['["office"="construction_company"]', '["craft"="builder"]', '["craft"="plumber"]', '["craft"="electrician"]'], k: ["строительство","строительная","ремонт квартир","сантехник","электрик"] },
    { id: "photo", n: "Фотостудия", f: ['["craft"="photographer"]', '["shop"="photo"]', '["craft"="photographic_laboratory"]'], k: ["фото","фотограф","фотостудия"] },
    { id: "hotel", n: "Гостиница / хостел", f: ['["tourism"="hotel"]', '["tourism"="hostel"]', '["tourism"="guest_house"]'], k: ["гостиница","отель","хостел"] }
  ]},
  { g: "Магазины", items: [
    { id: "supermarket", n: "Продукты / супермаркет", f: ['["shop"="supermarket"]', '["shop"="convenience"]'], k: ["продукты","супермаркет","магазин продуктов"] },
    { id: "clothes", n: "Одежда / обувь", f: ['["shop"="clothes"]', '["shop"="shoes"]'], k: ["одежда","обувь"] },
    { id: "electronics", n: "Электроника / телефоны", f: ['["shop"="electronics"]', '["shop"="mobile_phone"]', '["shop"="computer"]'], k: ["электроника","телефоны","смартфоны"] },
    { id: "hardware", n: "Стройматериалы / хозтовары", f: ['["shop"="hardware"]', '["shop"="doityourself"]', '["shop"="trade"]'], k: ["стройматериалы","хозтовары","строймаркет"] },
    { id: "furniture", n: "Мебель", f: ['["shop"="furniture"]', '["craft"="carpenter"]'], k: ["мебель"] },
    { id: "florist", n: "Цветы", f: ['["shop"="florist"]'], k: ["цветы","флорист"] },
    { id: "pet", n: "Зоомагазин", f: ['["shop"="pet"]'], k: ["зоомагазин","зоотовары"] },
    { id: "jewelry", n: "Ювелирный", f: ['["shop"="jewelry"]'], k: ["ювелирный","ювелир","золото"] },
    { id: "any_shop", n: "Любой магазин", f: ['["shop"]'], k: ["магазин"] }
  ]},
  { g: "Образование и дети", items: [
    { id: "school", n: "Школа", f: ['["amenity"="school"]'], k: ["школа"] },
    { id: "kindergarten", n: "Детский сад", f: ['["amenity"="kindergarten"]'], k: ["детский сад","садик"] },
    { id: "courses", n: "Курсы / учебный центр", f: ['["amenity"="language_school"]', '["amenity"="training"]', '["amenity"="music_school"]', '["office"="educational_institution"]'], k: ["курсы","учебный центр","английский","репетитор","обучение"] },
    { id: "university", n: "ВУЗ / колледж", f: ['["amenity"="university"]', '["amenity"="college"]'], k: ["университет","вуз","колледж"] }
  ]}
];
