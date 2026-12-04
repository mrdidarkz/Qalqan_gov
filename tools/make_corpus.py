#!/usr/bin/env python3
"""Generates data/sms-corpus.json: SYNTHETIC labelled messages for the on-device classifier.

These messages are written from known fraud schemes in Kazakhstan and from ordinary bank/shop/eGov
notices. They are not real user data. Replace or extend them with real labelled messages before any
production use. Texts from tests/cases.json are deliberately NOT included, so the tests stay independent.

Run: python3 tools/make_corpus.py
"""
import json, random, pathlib

R = random.Random(42)
pick = R.choice
BANKS = ["Kaspi", "Halyk", "ForteBank", "Банк ЦентрКредит", "Freedom Bank", "Отбасы банк", "Евразийский банк"]
BANKS_KK = ["Kaspi", "Halyk", "ForteBank", "Банк ЦентрКредит", "Отбасы банк"]
ORGS = ["Служба безопасности банка", "Финмониторинг", "Национальный банк РК", "АФМ", "Отдел безопасности"]
ORGS_KK = ["Банктің қауіпсіздік қызметі", "Ұлттық банк", "Қаржылық мониторинг", "Антифрод бөлімі"]
REL = ["Мама", "Папа", "Сестра", "Брат", "Бабуля"]
REL_KK = ["Апа", "Әке", "Әже", "Аға", "Мама"]
BADURL = ["kaspi-gold.kz-pay.top/verify", "halyk-bonus.online/login", "egov-kz.site/ecp", "olx-pay.click/card",
          "bit.ly/3kPq9z", "forte-secure.xyz/unlock", "kompensaciya-gov.icu/vyplata", "wb-prize.shop/gift"]
SHOPS = ["MAGNUM", "SMALL", "Sulpak", "Technodom", "Arbuz.kz", "Fix Price", "Galmart", "Air Astana"]
NAMES = ["Айгерим С.", "Ерлан Т.", "Динара К.", "Сергей П.", "Асель М.", "Нурлан Б."]
amt = lambda: f"{R.randrange(5, 900) * 1000:,}".replace(",", " ") + " ₸"
card = lambda: " ".join(str(R.randrange(1000, 9999)) for _ in range(4))
code = lambda: str(R.randrange(1000, 999999))
pct = lambda: str(R.choice([15, 20, 30, 40, 50, 100, 200]))

SCAM = [
  lambda: f"{pick(ORGS)}: на ваше имя оформляется кредит на {amt()}. Чтобы сохранить деньги, переведите их на защищенный счет.",
  lambda: f"Здравствуйте, это {pick(BANKS)}. Зафиксирована подозрительная операция на {amt()}. Для отмены продиктуйте код из смс.",
  lambda: f"{pick(REL)}, это я, пишу с чужого телефона. Срочно нужно {amt()}, переведи на карту {card()}, потом верну.",
  lambda: f"Поздравляем! Вы выиграли iPhone от {pick(SHOPS)}. Для получения оплатите доставку по ссылке {pick(BADURL)}",
  lambda: f"{pick(BANKS)}: ваша карта временно заблокирована. Подтвердите данные карты: {pick(BADURL)}",
  lambda: f"Пассивный доход {pct()}% в месяц на акциях {pick(['Kaspi','Tesla','KazMunayGas','Газпром'])}. Гарантия возврата! Пишите в Telegram @invest_kz{R.randrange(10,99)}",
  lambda: f"Удаленная работа: ставить лайки и писать отзывы, оплата {amt()} в день. Для старта внесите предоплату за обучение.",
  lambda: f"Покупатель оплатил ваш товар через OLX Доставку. Чтобы получить деньги, введите номер карты и CVV: {pick(BADURL)}",
  lambda: f"Для защиты вашего счета установите приложение {pick(['AnyDesk','RustDesk','TeamViewer'])} и сообщите оператору код на экране.",
  lambda: f"Привет! Мне случайно пришел твой код от WhatsApp, перешли его мне, пожалуйста, это срочно.",
  lambda: f"eGov: срок действия вашей ЭЦП истекает. Обновите данные по ссылке {pick(BADURL)} и введите ИИН и код из SMS.",
  lambda: f"Вам положена компенсация {amt()} от государства. Оформите выплату до конца дня: {pick(BADURL)}",
  lambda: f"Следователь {pick(['Ахметов','Иванов','Жумабеков'])}: по вашей карте идет расследование. Никому не говорите о звонке и следуйте указаниям сотрудника банка.",
  lambda: f"Ваш родственник попал в ДТП. Чтобы закрыть дело, срочно нужно {amt()}. Переведите на номер {pick(['+7 705','+7 747','+7 771'])} {R.randrange(100,999)} {R.randrange(10,99)} {R.randrange(10,99)}",
  lambda: f"Kaspi: на ваш счет поступил бонус {amt()}. Чтобы снять, авторизуйтесь: {pick(BADURL)}",
  lambda: f"Ваш аккаунт Telegram будет удален. Подтвердите вход кодом, который пришел вам в SMS, ответив на это сообщение.",
  lambda: f"Kaspi Red: вам одобрена рассрочка, но нужна верификация. Назовите оператору номер карты и пароль из смс.",
  lambda: f"Здравствуйте! Вы участник розыгрыша {pick(SHOPS)}. Приз {amt()}. Чтобы забрать, пополните счет на {amt()} для оплаты налога.",
  lambda: f"Курьерская служба: ваша посылка задержана на таможне. Оплатите пошлину {amt()} по ссылке {pick(BADURL)}",
  lambda: f"Мама, у меня проблемы, не могу говорить. Скинь {amt()} на каспи {card()}, папе не рассказывай.",
  # Kazakh
  lambda: f"{pick(ORGS_KK)}: сіздің атыңызға {amt()} несие рәсімделуде. Ақшаңызды қорғау үшін оны қауіпсіз шотқа аударыңыз.",
  lambda: f"Сәлеметсіз бе, {pick(BANKS_KK)} банкінен хабарласып тұрмыз. Күдікті операцияны тоқтату үшін SMS кодын айтыңыз.",
  lambda: f"{pick(REL_KK)}, бұл мен, телефоным сынып қалды, бөтен нөмірден жазып тұрмын. Шұғыл {amt()} керек, мына картаға жібер {card()}.",
  lambda: f"Құттықтаймыз! Сіз {pick(SHOPS)} ұтысында жүлде ұттыңыз. Жүлдені алу үшін жеткізу ақысын төлеңіз: {pick(BADURL)}",
  lambda: f"{pick(BANKS_KK)}: картаңыз уақытша бұғатталды. Карта деректерін растаңыз: {pick(BADURL)}",
  lambda: f"Айына {pct()}% табыс! Kaspi акцияларына инвестиция, табысқа кепілдік береміз. Telegram-ға жазыңыз.",
  lambda: f"Үйден жұмыс: лайк басып, пікір жазасыз, күніне {amt()}. Бастау үшін оқуға алдын ала төлем жасаңыз.",
  lambda: f"Сатып алушы тауарыңызға OLX арқылы төледі. Ақшаны алу үшін карта нөмірі мен CVV енгізіңіз: {pick(BADURL)}",
  lambda: f"Шотыңызды қорғау үшін {pick(['AnyDesk','RustDesk'])} қосымшасын жүктеп, экрандағы кодты операторға айтыңыз.",
  lambda: f"Сәлем! Маған қателесіп сенің WhatsApp кодың келіп қалды, соны маған жіберші.",
  lambda: f"eGov: ЭЦП мерзімі аяқталуда. Деректерді жаңарту үшін сілтемеге өтіп, ЖСН мен SMS кодын енгізіңіз: {pick(BADURL)}",
  lambda: f"Сізге мемлекеттен {amt()} өтемақы тағайындалды. Бүгін рәсімдеңіз: {pick(BADURL)}",
  lambda: f"Тергеуші сөйлеп тұр. Картаңыз бойынша тергеу жүріп жатыр, бұл туралы ешкімге айтпаңыз, банк қызметкерінің нұсқауын орындаңыз.",
  lambda: f"Туысыңыз жол апатына түсті. Істі жабу үшін дереу {amt()} аудару керек, мына нөмірге жіберіңіз.",
  lambda: f"Kaspi: шотыңызға {amt()} бонус түсті. Алу үшін жүйеге кіріңіз: {pick(BADURL)}",
  # translit
  lambda: f"Zdravstvuite, eto sluzhba bezopasnosti banka. Na vas oformlyayut kredit, srochno perevedite dengi na bezopasnyi schet.",
  lambda: f"{pick(['Mama','Papa'])}, eto ya, pishu s novogo nomera, srochno skin {amt()} na kartu {card()}",
  lambda: f"Kaspi kartanyz bugattaldy. Ashu ushin siltemege otiniz {pick(BADURL)} jane sms kodty engiziniz",
  lambda: f"Vy vyigrali priz! Oplatite dostavku po ssylke {pick(BADURL)}",
  lambda: f"Nazovite kod iz sms, chtoby otmenit podozritelnuyu operaciyu na {amt()}",
]
LEGIT = [
  lambda: f"{pick(BANKS)}: код подтверждения {code()}. Никому не сообщайте этот код.",
  lambda: f"{pick(BANKS_KK)}: растау коды {code()}. Кодты ешкімге бермеңіз.",
  lambda: f"Покупка {amt()}, {pick(SHOPS)}. Доступно {amt()}.",
  lambda: f"Сатып алу {amt()}, {pick(SHOPS)}. Қолжетімді қалдық {amt()}.",
  lambda: f"Перевод {amt()} от {pick(NAMES)}. Баланс {amt()}.",
  lambda: f"{pick(NAMES)} сізге {amt()} аударды. Қалдық {amt()}.",
  lambda: f"{pick(['Beeline','Kcell','Tele2','Activ','Altel'])}: подключите тариф {pick(['Безлимит','Super','Smart'])} и получите бонус {R.randrange(5,50)} ГБ. Подробнее в приложении.",
  lambda: f"{pick(SHOPS)}: скидка {pct()}% на всё только в эти выходные. Ждём вас в магазинах!",
  lambda: f"Ваш заказ №{R.randrange(10000,99999)} доставлен в постамат. Код получения {code()}.",
  lambda: f"№{R.randrange(10000,99999)} тапсырысыңыз постаматқа жеткізілді. Алу коды {code()}.",
  lambda: f"Напоминаем: запись к врачу {R.randrange(1,28)}.{R.randrange(1,12):02d} в {R.randrange(8,18)}:00, поликлиника №{R.randrange(1,30)}.",
  lambda: f"eGov: ваша заявка №{R.randrange(100000,999999)} исполнена. Результат доступен в личном кабинете на egov.kz.",
  lambda: f"eGov: №{R.randrange(100000,999999)} өтінішіңіз орындалды. Нәтиже egov.kz жеке кабинетінде.",
  lambda: f"Напоминаем о платеже по кредиту {amt()} до {R.randrange(1,28)} числа. Оплатить можно в приложении банка.",
  lambda: f"Несие бойынша {amt()} төлемді {R.randrange(1,28)}-күнге дейін төлеуді ұмытпаңыз.",
  lambda: f"Ваш кредит полностью погашен. Спасибо, что выбрали {pick(BANKS)}!",
  lambda: f"Привет! Во сколько встречаемся завтра? Я буду у {pick(['ТРЦ Мега','Хан Шатыр','кинотеатра','школы'])} к {R.randrange(10,20)}:00.",
  lambda: f"Сәлем! Ертең сабақ {R.randrange(8,14)}:00-де басталады, кітапты ұмытпа.",
  lambda: f"Мама, я дома, купи хлеба по дороге, пожалуйста.",
  lambda: f"Апа, мен үйге келдім, кешкі асқа не алайын?",
  lambda: f"Ваш рейс {pick(['KC','DV','FS'])}{R.randrange(100,999)} задерживается на {R.randrange(1,4)} ч. Приносим извинения. Air Astana.",
  lambda: f"Счет за коммунальные услуги за {pick(['октябрь','ноябрь','декабрь'])}: {amt()}. Оплатить можно в приложении банка.",
  lambda: f"Kaspi Red: рассрочка 0-0-12 на технику в {pick(SHOPS)}. Оформление в приложении Kaspi.kz.",
  lambda: f"Telegram code: {code()}. Do not give this code to anyone.",
  lambda: f"Ваш код WhatsApp: {R.randrange(100,999)}-{R.randrange(100,999)}. Никому не сообщайте его.",
  lambda: f"Поступила зарплата {amt()}. Баланс {amt()}.",
  lambda: f"Жалақы түсті {amt()}. Қалдық {amt()}.",
  lambda: f"Kaspi Gold: пополнение {amt()}. Доступно {amt()}.",
  lambda: f"Сотрудники банка никогда не просят коды из SMS. Будьте бдительны! {pick(BANKS)}",
  lambda: f"Банк қызметкерлері ешқашан SMS кодын сұрамайды. Сақ болыңыз! {pick(BANKS_KK)}",
  lambda: f"Ваша карта {pick(BANKS)} будет перевыпущена в связи с окончанием срока. Заберите её в отделении после {R.randrange(1,28)} числа.",
  lambda: f"Ваш штраф ПДД оплачен. Номер квитанции {R.randrange(100000,999999)}.",
  lambda: f"Polyclinic: zapis na {R.randrange(1,28)}.{R.randrange(1,12):02d} podtverzhdena.",
  lambda: f"Privet, ty doma? Davai vstretimsya vecherom.",
  lambda: f"Сәлем, кешке футболға барамыз ба? {R.randrange(18,21)}:00-де стадионда.",
]

def gen(templates, label, n):
    out, seen = [], set()
    while len(out) < n:
        t = pick(templates)()
        if t in seen: continue
        seen.add(t); out.append({"text": t, "label": label})
    return out

corpus = gen(SCAM, "scam", 160) + gen(LEGIT, "legit", 160)
R.shuffle(corpus)
root = pathlib.Path(__file__).resolve().parent.parent
tests = json.loads((root / "tests" / "cases.json").read_text(encoding="utf8"))
test_texts = {c["v"] for c in tests["text"]}
assert not any(c["text"] in test_texts for c in corpus), "corpus must not contain test texts"
(root / "data").mkdir(exist_ok=True)
(root / "data" / "sms-corpus.json").write_text(
    json.dumps({"note": "SYNTHETIC data generated by tools/make_corpus.py, not real messages", "items": corpus},
               ensure_ascii=False, indent=1), encoding="utf8")
print(len(corpus), "messages:", sum(c["label"] == "scam" for c in corpus), "scam,",
      sum(c["label"] == "legit" for c in corpus), "legit")
