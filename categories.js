// Направления деятельности → теги OpenStreetMap.
// f: список фильтров Overpass; k: синонимы для автоподбора из свободного текста.
window.CATEGORIES = [
  { g: "Авто", items: [
    { id: "car_repair", s: ["автосервис", "авторемонт", "автомастер", "сто$", "сервис авто", "autoservice", "auto service", "car service", "автотехцентр", "техцентр", "диагностик", "развал", "автоэлектр", "кузов", "покраск", "жөндеу"], n: "Автосервис / СТО", f: ['["shop"="car_repair"]', '["craft"="car_repair"]', '["amenity"="car_repair"]'], k: ["автосервис","сто","авторемонт","ремонт авто","автомастерская","шиномонтаж"] },
    { id: "tyres", s: ["шиномонтаж", "шины", "шин$", "tyre", "tire", "колес", "дөңгелек"], n: "Шиномонтаж / шины", f: ['["shop"="tyres"]', '["service:vehicle:tyres"="yes"]'], k: ["шины","шиномонтаж","колеса","резина"] },
    { id: "car_wash", s: ["автомойк", "мойка", "car wash", "carwash", "детейлинг", "detailing", "жуу"], n: "Автомойка", f: ['["amenity"="car_wash"]'], k: ["автомойка","мойка"] },
    { id: "car_parts", s: ["запчаст", "автозапчаст", "авторазбор", "разбор", "auto parts", "autoparts", "бөлшек"], n: "Автозапчасти", f: ['["shop"="car_parts"]'], k: ["автозапчасти","запчасти","автомагазин"] },
    { id: "car", s: ["автосалон", "дилер", "motors", "auto center"], n: "Автосалон", f: ['["shop"="car"]'], k: ["автосалон","продажа авто","дилер"] },
    { id: "fuel", n: "АЗС", f: ['["amenity"="fuel"]'], k: ["азс","заправка","бензин"] },
    { id: "driving_school", s: ["автошкол", "driving school", "жүргізуші"], n: "Автошкола", f: ['["amenity"="driving_school"]'], k: ["автошкола"] },
    { id: "car_rental", s: ["прокат авто", "аренда авто", "rent a car", "car rental", "прокат машин"], n: "Прокат авто", f: ['["amenity"="car_rental"]'], k: ["прокат авто","аренда авто","аренда машин"] },
    { id: "motorcycle", n: "Мото", f: ['["shop"="motorcycle"]', '["shop"="motorcycle_repair"]'], k: ["мото","мотоцикл"] }
  ]},
  { g: "Еда и напитки", items: [
    { id: "cafe", s: ["кафе", "кофейн", "coffee", "кофе"], n: "Кафе / кофейня", f: ['["amenity"="cafe"]'], k: ["кафе","кофейня","кофе"] },
    { id: "restaurant", s: ["ресторан", "restaurant", "мейрамхана"], n: "Ресторан", f: ['["amenity"="restaurant"]'], k: ["ресторан"] },
    { id: "fast_food", s: ["фастфуд", "шаурм", "донер", "бургер", "burger", "pizza", "пицц", "лаваш"], n: "Фастфуд", f: ['["amenity"="fast_food"]'], k: ["фастфуд","шаурма","донер","бургер","пицца"] },
    { id: "bar", n: "Бар / паб", f: ['["amenity"="bar"]', '["amenity"="pub"]'], k: ["бар","паб"] },
    { id: "bakery", n: "Пекарня / кондитерская", f: ['["shop"="bakery"]', '["shop"="pastry"]', '["shop"="confectionery"]'], k: ["пекарня","кондитерская","торты"] }
  ]},
  { g: "Медицина и здоровье", items: [
    { id: "dentist", s: ["стоматолог", "дентал", "dental", "dent", "зуб", "тіс"], n: "Стоматология", f: ['["amenity"="dentist"]', '["healthcare"="dentist"]'], k: ["стоматология","стоматолог","зубной","дантист"] },
    { id: "clinic", s: ["клиник", "медцентр", "медицинск", "clinic", "medical", "емхана"], n: "Клиника / медцентр", f: ['["amenity"="clinic"]', '["healthcare"="clinic"]', '["amenity"="doctors"]', '["healthcare"="doctor"]'], k: ["клиника","медцентр","медицинский центр","поликлиника","врач"] },
    { id: "hospital", n: "Больница", f: ['["amenity"="hospital"]'], k: ["больница","госпиталь"] },
    { id: "pharmacy", s: ["аптек", "pharma", "дәріхана"], n: "Аптека", f: ['["amenity"="pharmacy"]'], k: ["аптека"] },
    { id: "laboratory", s: ["лаборатор", "анализ", "lab$", "invitro", "olymp", "kdl"], n: "Лаборатория / анализы", f: ['["healthcare"="laboratory"]'], k: ["лаборатория","анализы"] },
    { id: "psychologist", s: ["психолог", "психотерап", "psycholog", "psychotherap", "коуч", "психиатр"], n: "Психолог / психотерапевт", f: ['["healthcare"="psychotherapist"]', '["healthcare:speciality"~"psych"]', '["office"="psychologist"]'], k: ["психолог","психотерапевт","психиатр"] },
    { id: "optician", s: ["оптика", "optic", "линз"], n: "Оптика", f: ['["shop"="optician"]'], k: ["оптика","очки"] },
    { id: "veterinary", s: ["ветеринар", "ветклиник", "vet$", "зоо-клиник", "мал дәрігер"], n: "Ветклиника", f: ['["amenity"="veterinary"]'], k: ["ветклиника","ветеринар","ветеринарная"] },
    { id: "massage", s: ["массаж", "massage", "спа$", "spa$", "остеопат", "мануальн"], n: "Массаж", f: ['["shop"="massage"]', '["healthcare"="physiotherapist"]'], k: ["массаж","физиотерапия"] }
  ]},
  { g: "Красота и спорт", items: [
    { id: "beauty", s: ["салон красоты", "красот", "beauty", "маникюр", "nail", "ногт", "косметолог", "бровей", "brow", "lash", "ресниц", "эпиляц", "сұлулық"], n: "Салон красоты", f: ['["shop"="beauty"]', '["shop"="cosmetics"]'], k: ["салон красоты","красота","маникюр","косметолог","ногти","бьюти"] },
    { id: "hairdresser", s: ["парикмахер", "барбер", "barber", "стрижк", "hair", "шаштараз"], n: "Парикмахерская / барбершоп", f: ['["shop"="hairdresser"]'], k: ["парикмахерская","барбершоп","барбер","стрижка"] },
    { id: "fitness", s: ["фитнес", "fitness", "спортзал", "тренажер", "тренажёр", "gym$", "кроссфит", "crossfit"], n: "Фитнес / спортзал", f: ['["leisure"="fitness_centre"]', '["leisure"="sports_centre"]'], k: ["фитнес","спортзал","тренажерный","тренажёрный","качалка","спорт"] },
    { id: "sauna", n: "Сауна / баня", f: ['["leisure"="sauna"]', '["amenity"="public_bath"]'], k: ["сауна","баня"] },
    { id: "tattoo", n: "Тату-салон", f: ['["shop"="tattoo"]'], k: ["тату"] }
  ]},
  { g: "Услуги и офисы", items: [
    { id: "lawyer", s: ["юрист", "юридическ", "адвокат", "нотариус", "law$", "legal", "заң"], n: "Юрист / адвокат", f: ['["office"="lawyer"]', '["office"="notary"]'], k: ["юрист","адвокат","юридическ","нотариус"] },
    { id: "accountant", s: ["бухгалтер", "аудит", "accounting", "консалтинг", "налог"], n: "Бухгалтерия", f: ['["office"="accountant"]', '["office"="tax_advisor"]'], k: ["бухгалтер","бухгалтерия","аудит"] },
    { id: "estate_agent", s: ["недвижимост", "риелтор", "риэлтор", "realty", "real estate", "жылжымайтын"], n: "Агентство недвижимости", f: ['["office"="estate_agent"]'], k: ["недвижимость","риелтор","риэлтор","агентство недвижимости"] },
    { id: "it", n: "IT-компания", f: ['["office"="it"]', '["office"="company"]["company"~"it|software",i]'], k: ["it","айти","разработка","программирование","софт"] },
    { id: "company", n: "Офис компании (любой)", f: ['["office"="company"]'], k: ["компания","офис","тоо","ооо"] },
    { id: "logistics", s: ["грузоперевоз", "перевоз", "переезд", "логист", "cargo", "карго", "газель", "доставк", "экспедир", "logistic", "грузчик", "жүк тасымал"], n: "Грузоперевозки / логистика", f: ['["office"="logistics"]', '["office"="moving_company"]', '["shop"="moving_company"]', '["industrial"="logistics"]'], k: ["грузоперевозки","логистика","перевозки","доставка","переезд","карго"] },
    { id: "travel_agency", n: "Турагентство", f: ['["shop"="travel_agency"]', '["office"="travel_agent"]'], k: ["турагентство","туризм","туры"] },
    { id: "insurance", n: "Страхование", f: ['["office"="insurance"]'], k: ["страхование","страховая"] },
    { id: "bank", n: "Банк", f: ['["amenity"="bank"]'], k: ["банк"] },
    { id: "advertising", s: ["реклам", "полиграф", "типограф", "печат", "print", "наружн", "баннер"], n: "Реклама / полиграфия", f: ['["office"="advertising_agency"]', '["shop"="copyshop"]', '["craft"="printer"]'], k: ["реклама","рекламное агентство","полиграфия","печать","типография"] },
    { id: "employment", n: "Кадровое агентство", f: ['["office"="employment_agency"]'], k: ["кадровое","рекрутинг","работа"] },
    { id: "laundry", s: ["химчистк", "прачечн", "laundry", "dry clean"], n: "Химчистка / прачечная", f: ['["shop"="dry_cleaning"]', '["shop"="laundry"]'], k: ["химчистка","прачечная"] },
    { id: "repair", s: ["ремонт телефон", "ремонт техник", "сервисный центр", "ремонт ноутбук", "ремонт компьютер", "service center"], n: "Ремонт техники / телефонов", f: ['["craft"="electronics_repair"]', '["shop"="mobile_phone"]["repair"]', '["shop"="electronics_repair"]', '["shop"="computer"]'], k: ["ремонт телефонов","ремонт техники","ремонт компьютеров","сервисный центр"] },
    { id: "construction", s: ["строител", "строй", "ремонт квартир", "отделк", "construction", "сантехник", "электрик", "құрылыс"], n: "Строительство / ремонт", f: ['["office"="construction_company"]', '["craft"="builder"]', '["craft"="plumber"]', '["craft"="electrician"]'], k: ["строительство","строительная","ремонт квартир","сантехник","электрик"] },
    { id: "photo", n: "Фотостудия", f: ['["craft"="photographer"]', '["shop"="photo"]', '["craft"="photographic_laboratory"]'], k: ["фото","фотограф","фотостудия"] },
    { id: "hotel", s: ["гостиниц", "отель", "hotel", "хостел", "hostel", "қонақ үй"], n: "Гостиница / хостел", f: ['["tourism"="hotel"]', '["tourism"="hostel"]', '["tourism"="guest_house"]'], k: ["гостиница","отель","хостел"] }
  ]},
  { g: "Услуги для дома и бизнеса", items: [
    { id: "waste", n: "Вывоз мусора / утилизация", s: ["мусор","отход","утилиз","тбо$","кгм$","вывоз","вторсыр","втормет","вторчер","металлолом","макулатур","контейнер","полигон","демонтаж","снос","waste","recycl","garbage","trash","қоқыс","қалдық"],
      f: ['["amenity"="recycling"]', '["amenity"="waste_transfer_station"]', '["industrial"="waste_handling"]', '["landuse"="landfill"]', '["office"="waste_management"]', '["craft"="recycling"]', '["shop"="scrap"]'],
      k: ["вывоз мусора","вывоз строительного мусора","вывоз КГМ","утилизация отходов","мусор","вывоз","утилизация","отходы","тбо","кгм","вторсырье","металлолом","макулатура","демонтаж","контейнер для мусора"], rel: ["logistics","construction","cleaning"] },
    { id: "evacuator", n: "Эвакуатор / техпомощь", s: ["эвакуат","evakuat","evacuat","tow$","towing","техпомощ","буксир","манипулятор"],
      f: ['["service"="towing"]', '["service:vehicle:towing"="yes"]', '["shop"="car_repair"]["towing"="yes"]'], k: ["эвакуатор","эвакуация","техпомощь","буксир"], rel: ["car_repair","logistics"] },
    { id: "cleaning", n: "Клининг / уборка", s: ["клининг","уборк","cleaning","clean","чистк","химчистка мебели","мойка окон","тазалау"],
      f: ['["office"="cleaning"]', '["craft"="cleaning"]', '["shop"="cleaning"]', '["office"="company"]["company"="cleaning"]'], k: ["клининг","клининговая компания","уборка квартир","мойка окон","уборка"], rel: ["laundry","waste"] },
    { id: "ceilings", n: "Натяжные потолки", s: ["потолк","потолок","ceiling","натяжн"], f: ['["shop"="ceiling"]', '["craft"="ceiling"]', '["shop"="interior_decoration"]'],
      k: ["натяжные потолки","потолки","потолок"], rel: ["construction","windows"] },
    { id: "windows", n: "Окна / двери", s: ["окна","окон","пластиковые","window","двер","door","жалюз","роллет"], f: ['["shop"="windows"]', '["craft"="window_construction"]', '["shop"="doors"]', '["shop"="curtain"]'],
      k: ["окна","пластиковые окна","двери","жалюзи"], rel: ["construction","ceilings"] },
    { id: "appliance_repair", n: "Ремонт бытовой техники", s: ["холодильник","стиральн","посудомо","бытовой техник","бытовая техника","appliance","кондиционер"],
      f: ['["craft"="appliance_repair"]', '["shop"="appliance"]["repair"]', '["craft"="electronics_repair"]'], k: ["ремонт холодильников","ремонт стиральных машин","ремонт бытовой техники"], rel: ["repair","aircon"] },
    { id: "aircon", n: "Кондиционеры / вентиляция", s: ["кондиционер","сплит","вентиляц","климат","hvac","air condition"], f: ['["craft"="hvac"]', '["shop"="air_conditioning"]'],
      k: ["кондиционеры","кондиционер","вентиляция","сплит-системы"], rel: ["construction","electronics"] },
    { id: "security", n: "Охрана / видеонаблюдение", s: ["охран","security","видеонаблюд","сигнализац","домофон","күзет"], f: ['["office"="security"]', '["shop"="security"]'],
      k: ["охрана","чоп","видеонаблюдение","сигнализация"], rel: ["it","repair"] },
    { id: "taxi", n: "Такси / трансфер", s: ["такси","taxi","трансфер","transfer"], f: ['["office"="taxi"]', '["amenity"="taxi"]'], k: ["такси","трансфер"], rel: ["car_rental","logistics"] },
    { id: "funeral", n: "Ритуальные услуги", s: ["ритуал","похорон","funeral","памятник"], f: ['["shop"="funeral_directors"]', '["amenity"="funeral_hall"]', '["craft"="stonemason"]'],
      k: ["ритуальные услуги","похороны","памятники"], rel: [] },
    { id: "tailor", n: "Ателье / ремонт одежды", s: ["ателье","швейн","пошив","tailor","ремонт одежд","тігін"], f: ['["shop"="tailor"]', '["craft"="tailor"]', '["craft"="dressmaker"]'],
      k: ["ателье","пошив","ремонт одежды"], rel: ["clothes","laundry"] },
    { id: "keys", n: "Ремонт обуви / ключи", s: ["ремонт обуви","обувн мастер","ключ","замк","key"], f: ['["craft"="shoemaker"]', '["craft"="key_cutter"]', '["shop"="locksmith"]', '["craft"="locksmith"]'],
      k: ["ремонт обуви","изготовление ключей","вскрытие замков"], rel: ["tailor"] },
    { id: "events", n: "Праздники / кейтеринг / ивент", s: ["ивент","event","праздник","кейтеринг","catering","банкет","тойхана","той$","свадеб","wedding","аниматор","шар"], f: ['["amenity"="events_venue"]', '["shop"="party"]', '["craft"="caterer"]', '["amenity"="banquet_hall"]'],
      k: ["праздники","ивент","кейтеринг","банкетный зал","тойхана","свадьба","аниматоры"], rel: ["restaurant","photo"] },
    { id: "kids", n: "Детские центры / секции", s: ["детск","kids","развивающ","секци","танц","dance","йог","yoga","бассейн","плаван"], f: ['["amenity"="childcare"]', '["leisure"="dance"]', '["sport"="yoga"]', '["leisure"="swimming_pool"]["access"!="private"]["name"]'],
      k: ["детский центр","секции","танцы","йога","бассейн","развивающий центр"], rel: ["courses","fitness"] }
  ]},
  { g: "Магазины", items: [
    { id: "supermarket", n: "Продукты / супермаркет", f: ['["shop"="supermarket"]', '["shop"="convenience"]'], k: ["продукты","супермаркет","магазин продуктов"] },
    { id: "clothes", n: "Одежда / обувь", f: ['["shop"="clothes"]', '["shop"="shoes"]'], k: ["одежда","обувь"] },
    { id: "electronics", n: "Электроника / телефоны", f: ['["shop"="electronics"]', '["shop"="mobile_phone"]', '["shop"="computer"]'], k: ["электроника","телефоны","смартфоны"] },
    { id: "hardware", n: "Стройматериалы / хозтовары", f: ['["shop"="hardware"]', '["shop"="doityourself"]', '["shop"="trade"]'], k: ["стройматериалы","хозтовары","строймаркет"] },
    { id: "furniture", s: ["мебел", "furniture", "кухни на заказ", "шкаф"], n: "Мебель", f: ['["shop"="furniture"]', '["craft"="carpenter"]'], k: ["мебель"] },
    { id: "florist", s: ["цвет", "флорист", "flower", "букет", "гүл"], n: "Цветы", f: ['["shop"="florist"]'], k: ["цветы","флорист"] },
    { id: "pet", n: "Зоомагазин", f: ['["shop"="pet"]'], k: ["зоомагазин","зоотовары"] },
    { id: "jewelry", n: "Ювелирный", f: ['["shop"="jewelry"]'], k: ["ювелирный","ювелир","золото"] },
    { id: "any_shop", n: "Любой магазин", f: ['["shop"]'], k: ["магазин"] }
  ]},
  { g: "Образование и дети", items: [
    { id: "school", n: "Школа", f: ['["amenity"="school"]'], k: ["школа"] },
    { id: "kindergarten", n: "Детский сад", f: ['["amenity"="kindergarten"]'], k: ["детский сад","садик"] },
    { id: "courses", s: ["курсы", "учебный центр", "обучени", "репетитор", "english", "language", "academy", "академи", "school of"], n: "Курсы / учебный центр", f: ['["amenity"="language_school"]', '["amenity"="training"]', '["amenity"="music_school"]', '["office"="educational_institution"]'], k: ["курсы","учебный центр","английский","репетитор","обучение"] },
    { id: "university", n: "ВУЗ / колледж", f: ['["amenity"="university"]', '["amenity"="college"]'], k: ["университет","вуз","колледж"] }
  ]}
];
