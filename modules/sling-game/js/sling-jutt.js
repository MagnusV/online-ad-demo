/* Angry Kremlinsi jutt: punkri telefon, reaktsioonid mängijale ja vastaste oma naljad. Kõik laused on välja mõeldud, päris inimeste tsitaate ei ole.
 * Iga lause on [eesti, inglise, vene, ukraina]; fail lisab tõlked ise sõnastikku (SlingI18n.dict).
 * koned[tase] = [[kes, lause], ...], kes: P = Pealik (foe-5), K = kindral (foe-3), A = automaatvastaja.
 * oma[tegelane][olukord] = laused juurde failis sling-shell.js olevatele (LINES); 'by:<kuul>' tuleb siis, kui just see kuul teda esimest korda tabab.
 * paarid = kahekõned, mis eeldavad, et tasemel on see materjal. reakt[mis juhtus] = kahekõned mängija tegevuse kohta.
 */
(function () {
  var J = {
    nimed: { P: ['Pealik', 'The Boss', 'Главный', 'Головний'], K: ['Kindral', 'General', 'Генерал', 'Генерал'], A: ['Automaatvastaja', 'Answering machine', 'Автоответчик', 'Автовідповідач'] },
    pealkiri: ['Punkri telefon', 'Bunker phone', 'Телефон в бункере', 'Телефон у бункері'],
    koned: [
      [['P', ['Kas värav peab?', 'Will the gate hold?', 'Ворота выдержат?', 'Ворота витримають?']], ['K', ['Peab küll. Kui keegi seda ei puuduta.', 'It will. As long as nobody touches it.', 'Выдержат. Если их никто не тронет.', 'Витримають. Якщо їх ніхто не чіпатиме.']]],
      [['P', ['Miks torn nii kõrge on?', 'Why is the tower so tall?', 'Почему башня такая высокая?', 'Чому вежа така висока?']], ['K', ['Et näha, kus bensiinijärjekord lõpeb.', 'To see where the petrol queue ends.', 'Чтобы видеть, где кончается очередь за бензином.', 'Щоб бачити, де закінчується черга по бензин.']]],
      [['P', ['Miks kindlus klaasist on?', 'Why is the fortress made of glass?', 'Почему крепость стеклянная?', 'Чому фортеця скляна?']], ['K', ['Te nõudsite läbipaistvust.', 'You demanded transparency.', 'Вы требовали прозрачности.', 'Ви вимагали прозорості.']]],
      [['P', ['Kes meid ründab?', 'Who is attacking us?', 'Кто на нас напал?', 'Хто на нас напав?']], ['K', ['Flamingo, seeme ja üks koer.', 'A flamingo, a seed and a dog.', 'Фламинго, семечко и одна собака.', 'Фламінго, насінина й один собака.']], ['P', ['Kirjutage: kogu lääs.', 'Write down: the entire West.', 'Пишите: весь Запад.', 'Пишіть: увесь Захід.']]],
      [['P', ['Kas müür peab traktorile vastu?', 'Will the wall stop a tractor?', 'Стена выдержит трактор?', 'Стіна витримає трактор?']], ['K', ['Millisele traktorile?', 'Which tractor?', 'Какой трактор?', 'Який трактор?']], ['P', ['Sellele, mis meie tanki ära viis.', 'The one that took our tank.', 'Тот, что увёз наш танк.', 'Той, що потягнув наш танк.']]],
      [['P', ['Mis seal paukus?', 'What was that bang?', 'Что там бахнуло?', 'Що там бахнуло?']], ['K', ['Ainult plaks.', 'Just a clap.', 'Просто хлопок.', 'Просто хлопок.']], ['P', ['Kui suur plaks?', 'How big a clap?', 'Большой хлопок?', 'Великий хлопок?']], ['K', ['Akent enam ei ole.', 'The window is gone.', 'Окна больше нет.', 'Вікна більше немає.']]],
      [['P', ['Miks seal kaks torni on?', 'Why are there two towers?', 'Почему там две башни?', 'Чому там дві вежі?']], ['K', ['Üks teile näitamiseks, teine varastamiseks.', 'One to show you, one to steal from.', 'Одна для показа, другая для воровства.', 'Одна для показу, друга для крадіжок.']]],
      [['P', ['Kas õhutõrje töötab?', 'Is the air defence working?', 'ПВО работает?', 'ППО працює?']], ['K', ['Töötab. Lennujaamad panime igaks juhuks kinni.', 'It is. We closed the airports just in case.', 'Работает. Аэропорты на всякий случай закрыли.', 'Працює. Аеропорти про всяк випадок закрили.']]],
      [['P', ['Kas sild kannab tanki?', 'Can the bridge carry a tank?', 'Мост выдержит танк?', 'Міст витримає танк?']], ['K', ['Kannab. Tanki ei ole.', 'It can. There is no tank.', 'Выдержит. Танка нет.', 'Витримає. Танка немає.']]],
      [['P', ['Kas see on kogu meie bensiin?', 'Is this all our petrol?', 'Это весь наш бензин?', 'Це весь наш бензин?']], ['K', ['Ei. Üks tünn on tühi.', 'No. One barrel is empty.', 'Нет. Одна бочка пустая.', 'Ні. Одна бочка порожня.']]],
      [['P', ['Miks te mäe otsas olete?', 'Why are you up on the hill?', 'Почему вы на горе?', 'Чому ви на горі?']], ['K', ['Mujal ei ole levi.', 'No signal anywhere else.', 'В других местах нет связи.', 'Деінде немає зв\'язку.']], ['P', ['Kes selle välja lülitas?', 'Who switched it off?', 'Кто её отключил?', 'Хто його вимкнув?']], ['K', ['Teie.', 'You did.', 'Вы.', 'Ви.']]],
      [['P', ['Kes pani lõhkeaine kindluse alla?', 'Who put explosives under the fortress?', 'Кто положил взрывчатку под крепость?', 'Хто поклав вибухівку під фортецю?']], ['K', ['Teie allkiri on all.', 'Your signature is on it.', 'Там ваша подпись.', 'Там ваш підпис.']]],
      [['P', ['Kus raketid on?', 'Where are the missiles?', 'Где ракеты?', 'Де ракети?']], ['K', ['Otsas. Aga leidsime suure kivi.', 'Gone. But we found a big rock.', 'Кончились. Но мы нашли большой камень.', 'Скінчилися. Але ми знайшли великий камінь.']]],
      [['P', ['Millal me läbi räägime?', 'When do we negotiate?', 'Когда будут переговоры?', 'Коли будуть переговори?']], ['K', ['Järgmisel aastal.', 'Next year.', 'В следующем году.', 'Наступного року.']], ['P', ['Ja kui küsitakse uuesti?', 'And if they ask again?', 'А если спросят снова?', 'А якщо спитають знову?']], ['K', ['Siis ülejärgmisel.', 'Then the year after.', 'Тогда ещё через год.', 'Тоді ще за рік.']]],
      [['P', ['Miks kivi nööri otsas ripub?', 'Why is a rock hanging on a rope?', 'Почему камень висит на верёвке?', 'Чому камінь висить на мотузці?']], ['K', ['Kraana müüdi maha.', 'The crane got sold.', 'Кран продали.', 'Кран продали.']]],
      [['P', ['Kus laevastik on?', 'Where is the fleet?', 'Где флот?', 'Де флот?']], ['K', ['Saare all.', 'Under the island.', 'Под островом.', 'Під островом.']]],
      [['P', ['Kust me bensiini ostame?', 'Where do we buy petrol?', 'Где мы покупаем бензин?', 'Де ми купуємо бензин?']], ['K', ['Nendelt, kellele me naftat müüme.', 'From those we sell our oil to.', 'У тех, кому продаём нефть.', 'У тих, кому продаємо нафту.']]],
      [['P', ['Kumb küngas on meie oma?', 'Which hill is ours?', 'Который холм наш?', 'Котрий пагорб наш?']], ['K', ['See, mida täna ei rünnata.', 'The one not under attack today.', 'Тот, который сегодня не атакуют.', 'Той, який сьогодні не атакують.']]],
      [['P', ['Kas kuplid on kullast?', 'Are the domes real gold?', 'Купола золотые?', 'Бані золоті?']], ['K', ['Olid. Nüüd on kuldne värv.', 'They were. Now it is gold paint.', 'Были. Теперь это золотая краска.', 'Були. Тепер це золота фарба.']], ['P', ['Ja värv?', 'And the paint?', 'А краска?', 'А фарба?']], ['K', ['Võlgu.', 'On credit.', 'В долг.', 'У борг.']]],
      [['P', ['Saatke abivägi!', 'Send reinforcements!', 'Пришлите подкрепление!', 'Надішліть підкріплення!']], ['K', ['Teie olete abivägi.', 'You are the reinforcements.', 'Вы и есть подкрепление.', 'Ви і є підкріплення.']]],
      [['P', ['Mida telekas näitab?', 'What is on TV?', 'Что показывает телевизор?', 'Що показує телевізор?']], ['K', ['Et me võidame.', 'That we are winning.', 'Что мы побеждаем.', 'Що ми перемагаємо.']], ['P', ['Ja aken?', 'And the window?', 'А окно?', 'А вікно?']], ['K', ['Aknad käskisite kinni lüüa.', 'You had the windows boarded up.', 'Окна вы велели заколотить.', 'Вікна ви наказали забити.']]],
      [['P', ['Miks meie sõdurid puuris on?', 'Why are our soldiers in cages?', 'Почему наши солдаты в клетках?', 'Чому наші солдати в клітках?']], ['K', ['Muidu lähevad koju.', 'Otherwise they go home.', 'Иначе уйдут домой.', 'Інакше підуть додому.']]],
      [['P', ['Kus plaan on?', 'Where is the plan?', 'Где план?', 'Де план?']], ['K', ['Internetis.', 'On the internet.', 'В интернете.', 'В інтернеті.']], ['P', ['Ja kus internet on?', 'And where is the internet?', 'А где интернет?', 'А де інтернет?']]],
      [['P', ['Mitu inimest punkrisse mahub?', 'How many people fit in the bunker?', 'Сколько людей влезет в бункер?', 'Скільки людей влізе в бункер?']], ['K', ['Üks. Ja tema laud.', 'One. And his table.', 'Один. И его стол.', 'Один. І його стіл.']]],
      [['P', ['Kas rahvas saatis küsimusi?', 'Did the people send questions?', 'Народ прислал вопросы?', 'Народ надіслав запитання?']], ['K', ['Kaks miljonit.', 'Two million.', 'Два миллиона.', 'Два мільйони.']], ['P', ['Mitmele ma vastan?', 'How many do I answer?', 'На сколько я отвечу?', 'На скільки я відповім?']], ['K', ['Kolmele. Need kirjutasime ise.', 'Three. We wrote those ourselves.', 'На три. Их мы написали сами.', 'На три. Їх ми написали самі.']]],
      [['P', ['Kindral, kas sild peab?', 'General, will the bridge hold?', 'Генерал, мост выдержит?', 'Генерале, міст витримає?']], ['K', ['Paberil peab. Ma seisan igaks juhuks ääre peal.', 'On paper, yes. I am standing at the edge just in case.', 'На бумаге да. Я на всякий случай стою с краю.', 'На папері так. Я про всяк випадок стою скраю.']]]
    ],
    lopp: [['P', ['Halloo? Kindral? Kas keegi on seal?', 'Hello? General? Is anyone there?', 'Алло? Генерал? Есть там кто?', 'Алло? Генерале? Є там хтось?']], ['A', ['Teie kõne on meile väga tähtis. Palun oodake.', 'Your call is very important to us. Please hold.', 'Ваш звонок очень важен для нас. Ждите.', 'Ваш дзвінок дуже важливий для нас. Зачекайте.']]],
    uks: [['Riigitelevisioon: kindlus langes ühest kuulist, aruandesse kirjutati sada', 'State TV: the fortress fell to one shot, the report says a hundred', 'Гостелевидение: крепость пала от одного снаряда, в отчёт записали сто', 'Держтелебачення: фортеця впала від одного снаряда, у звіт записали сто'], ['Riigitelevisioon: üks kuul ei saa kindlust lõhkuda, kindlust seega ei olnud', 'State TV: one shot cannot destroy a fortress, so there was no fortress', 'Гостелевидение: один снаряд не может разрушить крепость, значит, её не было', 'Держтелебачення: один снаряд не може зруйнувати фортецю, отже, її не було']],
    reakt: {
      uuesti: [[['Ta on jälle siin.', 'He is here again.', 'Он снова здесь.', 'Він знову тут.'], ['Pane vesi keema.', 'Put the kettle on.', 'Ставь чайник.', 'Став чайник.']], [['Mitmes kord see on?', 'How many times is that now?', 'Который это раз?', 'Котрий це раз?'], ['Ütle, et esimene. Siis on viisakam.', 'Say the first. It is more polite.', 'Скажи, что первый. Так вежливее.', 'Скажи, що перший. Так ввічливіше.']]],
      mooda: [[['Ta lasi jälle mööda.', 'He missed again.', 'Он опять промазал.', 'Він знову схибив.'], ['Kiida teda. Äkki läheb ära.', 'Praise him. Maybe he will leave.', 'Похвали его. Вдруг уйдёт.', 'Похвали його. Може, піде.']], [['Kas ta sihib meid?', 'Is he aiming at us?', 'Он в нас целится?', 'Він у нас цілиться?'], ['Ei. Ta õpib meie kindralilt.', 'No. He is learning from our general.', 'Нет. Он учится у нашего генерала.', 'Ні. Він вчиться в нашого генерала.']]],
      viimane: [[['Tal on üks kuul alles.', 'He has one shot left.', 'У него остался один снаряд.', 'У нього лишився один снаряд.'], ['Meil ka. Kelle käes see on?', 'So do we. Who has it?', 'У нас тоже. У кого он?', 'У нас теж. У кого він?']], [['See on ta viimane kuul!', 'That is his last shot!', 'Это его последний снаряд!', 'Це його останній снаряд!'], ['Meie viimane saabus ka eile.', 'Ours arrived yesterday too.', 'Наш последний тоже пришёл вчера.', 'Наш останній теж прийшов учора.']]],
      bensiin: [[['Kas see oli meie bensiin?', 'Was that our petrol?', 'Это был наш бензин?', 'Це був наш бензин?'], ['Nüüd on puudus ametlik.', 'Now the shortage is official.', 'Теперь дефицит официальный.', 'Тепер дефіцит офіційний.']], [['Tünn läks õhku!', 'The barrel blew up!', 'Бочка взлетела!', 'Бочка злетіла!'], ['Hea. Üks järjekord vähem.', 'Good. One queue less.', 'Хорошо. Одной очередью меньше.', 'Добре. Однією чергою менше.']]],
      vaatab: [[['Ta vaatab meid!', 'He is watching us!', 'Он на нас смотрит!', 'Він на нас дивиться!'], ['Tõmba kõht sisse.', 'Suck your belly in.', 'Втяни живот.', 'Втягни живіт.']], [['Miks ta nii lähedalt vaatab?', 'Why is he looking so closely?', 'Чего он так близко смотрит?', 'Чого він так близько дивиться?'], ['Loeb kokku, mitu kiivrit puudu on.', 'Counting how many helmets are missing.', 'Считает, скольких касок не хватает.', 'Рахує, скількох касок бракує.']]],
      vaikus: [[['Kas ta jäi magama?', 'Did he fall asleep?', 'Он что, уснул?', 'Він що, заснув?'], ['Tasa! Me võidame!', 'Quiet! We are winning!', 'Тише! Мы побеждаем!', 'Тихо! Ми перемагаємо!']], [['Miks ta ei lase?', 'Why is he not shooting?', 'Почему он не стреляет?', 'Чому він не стріляє?'], ['Äkki tal on ka lõunapaus.', 'Maybe he has a lunch break too.', 'Может, у него тоже обед.', 'Може, у нього теж обід.']]],
      tagasi: [[['Ta tuli tagasi!', 'He came back!', 'Он вернулся!', 'Він повернувся!'], ['Aga me ju teatasime, et võitsime.', 'But we already announced our victory.', 'Но мы же объявили, что победили.', 'Але ж ми оголосили, що перемогли.']], [['Eile öeldi, et ta alistus.', 'Yesterday they said he gave up.', 'Вчера сказали, что он сдался.', 'Учора сказали, що він здався.'], ['Seda ütles telekas.', 'The TV said that.', 'Это сказал телевизор.', 'Це сказав телевізор.']]],
      oo: [[['Kell on palju. Kas tal kodu ei ole?', 'It is late. Does he not have a home?', 'Поздно уже. У него дома нет?', 'Вже пізно. У нього дому немає?'], ['On. Sellepärast ta tulistabki.', 'He does. That is why he is shooting.', 'Есть. Поэтому он и стреляет.', 'Є. Тому він і стріляє.']], [['Miks ta öösel ei maga?', 'Why is he up at night?', 'Почему он ночью не спит?', 'Чому він уночі не спить?'], ['Meie pärast. Ole uhke.', 'Because of us. Be proud.', 'Из-за нас. Гордись.', 'Через нас. Пишайся.']]],
      uusaasta: [[['Head uut aastat!', 'Happy New Year!', 'С Новым годом!', 'З Новим роком!'], ['Kas vana plaan sai läbi?', 'Is the old plan finished?', 'А старый план закончился?', 'А старий план закінчився?']], [['Mida sa uueks aastaks soovisid?', 'What did you wish for the new year?', 'Что ты загадал на Новый год?', 'Що ти загадав на Новий рік?'], ['Teist saabast.', 'A second boot.', 'Второй сапог.', 'Другий чобіт.']]]
    },
    paarid: [
      ['barrel', ['Miks sa tünni valvad?', 'Why are you guarding a barrel?', 'Зачем ты охраняешь бочку?', 'Навіщо ти охороняєш бочку?'], ['Seal on kümme liitrit. Ma olen rikas.', 'It holds ten litres. I am rich.', 'Там десять литров. Я богат.', 'Там десять літрів. Я багатий.']],
      ['tv', ['Mis telekast tuleb?', 'What is on TV?', 'Что по телевизору?', 'Що по телевізору?'], ['Meie võit. Kordusena.', 'Our victory. A rerun.', 'Наша победа. Повтор.', 'Наша перемога. Повтор.']],
      ['cage', ['Miks me puuris oleme?', 'Why are we in a cage?', 'Почему мы в клетке?', 'Чому ми в клітці?'], ['Öeldi, et see on eriline kaitse.', 'They said it is special protection.', 'Сказали, это особая защита.', 'Сказали, це особливий захист.']],
      ['glass', ['Kes ehitab müüri klaasist?', 'Who builds a wall out of glass?', 'Кто строит стену из стекла?', 'Хто будує стіну зі скла?'], ['See, kes klaasi müüb.', 'The one who sells glass.', 'Тот, кто продаёт стекло.', 'Той, хто продає скло.']],
      ['wire', ['Okastraat on valepidi.', 'The barbed wire is facing the wrong way.', 'Колючая проволока не той стороной.', 'Колючий дріт не тим боком.'], ['Ei ole. See on meie jaoks.', 'It is not. It is there for us.', 'Той. Это для нас.', 'Тим. Це для нас.']],
      ['facade', ['See müür on ju maalitud!', 'But this wall is painted on!', 'Эта стена нарисованная!', 'Ця стіна намальована!'], ['Tasa. Kunstnik on nüüd minister.', 'Quiet. The artist is a minister now.', 'Тише. Художник теперь министр.', 'Тихо. Художник тепер міністр.']],
      ['tnt', ['Mis selles kastis on?', 'What is in that crate?', 'Что в этом ящике?', 'Що в цьому ящику?'], ['Kirjas on ainult: ära istu.', 'It only says: do not sit.', 'Написано только: не садиться.', 'Написано лише: не сідати.']],
      ['speaker', ['Kas selle saab vaiksemaks keerata?', 'Can we turn that thing down?', 'Можно сделать потише?', 'Можна зробити тихіше?'], ['Eelmine küsis sama.', 'The last guy asked the same.', 'Прошлый спрашивал то же самое.', 'Попередній питав те саме.']]
    ],
    oma: {
      'foe-1': {
        fall: [['Hoone langetas end vabatahtlikult.', 'The building came down voluntarily.', 'Здание опустилось добровольно.', 'Будівля опустилася добровільно.']],
        near: [['Seda te ei näinud.', 'You did not see that.', 'Вы этого не видели.', 'Ви цього не бачили.']],
        last: [['Siin ei ole kedagi. Ka mind mitte.', 'There is nobody here. Not even me.', 'Здесь никого нет. Меня тоже.', 'Тут нікого немає. Мене теж.'], ['Pressikonverents jääb ära. Publik sai otsa.', 'Press conference cancelled. We ran out of audience.', 'Брифинга не будет. Публика кончилась.', 'Брифінгу не буде. Публіка скінчилася.']],
        start: [['Enne küsimusi jagan vastused kätte.', 'Before questions, I will hand out the answers.', 'Перед вопросами раздам ответы.', 'Перед запитаннями роздам відповіді.']],
        idle: [['Kirjutage: ilm on hea ja müür ka.', 'Write: the weather is fine and so is the wall.', 'Пишите: погода хорошая, стена тоже.', 'Пишіть: погода гарна, стіна теж.'], ['Jah tähendab ei. Ei tähendab varsti.', 'Yes means no. No means soon.', 'Да значит нет. Нет значит скоро.', 'Так означає ні. Ні означає скоро.']],
        aim: [['Palun ainult registreeritud kuulid!', 'Registered shots only, please!', 'Только аккредитованные снаряды!', 'Лише акредитовані снаряди!']],
        down: [['Teda ei ole kunagi olnudki.', 'He never existed.', 'Его никогда и не было.', 'Його ніколи й не було.']],
        miss: [['Kinnitan: tabamus jäi ära.', 'I confirm: the hit was cancelled.', 'Подтверждаю: попадание отменено.', 'Підтверджую: влучання скасовано.']],
        hurt: [['Mul ei ole valus. See on kuulujutt.', 'I am not in pain. That is a rumour.', 'Мне не больно. Это слухи.', 'Мені не боляче. Це чутки.']],
        gloat: [['Pressiteade oli valmis juba hommikul.', 'The press release was ready this morning.', 'Пресс-релиз был готов ещё утром.', 'Пресреліз був готовий ще зранку.']],
        'by:basic': [['Koera siin ei olnud. Haukus tuul.', 'There was no dog. The wind barked.', 'Собаки не было. Лаял ветер.', 'Собаки не було. Гавкав вітер.']],
        'by:heavy': [['Traktor sõitis siit juhuslikult läbi.', 'The tractor just happened to pass through.', 'Трактор проезжал тут случайно.', 'Трактор проїжджав тут випадково.']],
        'by:split': [['Seeme istutati meie loal.', 'The seed was planted with our permission.', 'Семечко посадили с нашего разрешения.', 'Насінину посадили з нашого дозволу.']],
        'by:boost': [['See oli roosa ilmajaam.', 'That was a pink weather station.', 'Это была розовая метеостанция.', 'Це була рожева метеостанція.']],
        'by:bomb': [['Plaks oli väga vaikne.', 'It was a very quiet clap.', 'Хлопок был очень тихий.', 'Хлопок був дуже тихий.']]
      },
      'foe-2': {
        fall: [['See tsement oli vist jahu.', 'I think that cement was flour.', 'Цемент, кажется, был мукой.', 'Цемент, здається, був борошном.']],
        near: [['Peaaegu tabas ladu! Tühja ladu.', 'It almost hit the warehouse! The empty one.', 'Чуть не попал в склад! Пустой.', 'Ледь не влучив у склад! Порожній.']],
        last: [['Kellele ma nüüd suppi ei anna?', 'Who do I refuse soup to now?', 'Кому я теперь не дам супа?', 'Кому я тепер не дам супу?'], ['Kõik varud on nüüd minu!', 'All the supplies are mine now!', 'Все запасы теперь мои!', 'Усі запаси тепер мої!']],
        start: [['Kõik on olemas, ainult mitte siin.', 'We have everything, just not here.', 'Всё есть, только не здесь.', 'Усе є, тільки не тут.']],
        idle: [['Kolm saabast kahe mehe peale. Jagub.', 'Three boots for two men. Plenty.', 'Три сапога на двоих. Хватит.', 'Три чоботи на двох. Вистачить.'], ['Raha kadus, aga kviitung on alles.', 'The money is gone, but I kept the receipt.', 'Деньги пропали, но чек остался.', 'Гроші зникли, але чек лишився.']],
        aim: [['Ära lase, meil on inventuur!', 'Do not shoot, we are taking stock!', 'Не стреляй, у нас учёт!', 'Не стріляй, у нас переоблік!']],
        down: [['Kandke ta maha, koos kiivriga.', 'Write him off, helmet included.', 'Спишите его, вместе с каской.', 'Спишіть його, разом із каскою.']],
        miss: [['Ladu jäi terveks. Seal polnud midagi.', 'The warehouse survived. It was empty.', 'Склад цел. Там ничего не было.', 'Склад цілий. Там нічого не було.']],
        hurt: [['Plaastri eest saadan arve.', 'I will bill you for the plaster.', 'За пластырь пришлю счёт.', 'За пластир надішлю рахунок.']],
        gloat: [['Võitsime! Üks labidas jäi ülegi.', 'We won! We even have a spade left over.', 'Победа! Даже одна лопата осталась.', 'Перемога! Навіть одна лопата лишилася.']],
        'by:basic': [['Koeratoitu meil laos ei ole!', 'We have no dog food in stock!', 'Собачьего корма на складе нет!', 'Собачого корму на складі немає!']],
        'by:heavy': [['Sellele traktorile müüsin ma ise diislit!', 'I sold diesel to that tractor myself!', 'Этому трактору я сам продавал солярку!', 'Цьому трактору я сам продавав солярку!']],
        'by:split': [['Lõpuks ometi toiduabi!', 'Food aid at last!', 'Наконец-то продуктовая помощь!', 'Нарешті продуктова допомога!']],
        'by:boost': [['Kandke kirja: üks lind, peaaegu uus.', 'Put it on the list: one bird, nearly new.', 'Запишите: одна птица, почти новая.', 'Запишіть: один птах, майже новий.']],
        'by:bomb': [['See oli viimane terve riiul!', 'That was the last shelf standing!', 'Это была последняя целая полка!', 'Це була остання ціла полиця!']]
      },
      'foe-3': {
        fall: [['Vallutasin just maapinna!', 'I have just conquered the ground!', 'Я только что взял землю!', 'Я щойно захопив землю!']],
        near: [['Kõik pikali! Mina esimesena!', 'Everybody down! Me first!', 'Всем лечь! Я первый!', 'Усім лягти! Я перший!']],
        last: [['Rivistuge! Üks. Valmis.', 'Line up! One. Done.', 'Стройся! Один. Готово.', 'Шикуйсь! Один. Готово.'], ['Kus on väljapääs? Küsin taktikaliselt.', 'Where is the exit? A tactical question.', 'Где выход? Спрашиваю тактически.', 'Де вихід? Питаю тактично.']],
        start: [['Kell kolm võidame, kell neli on lõuna.', 'We win at three, lunch is at four.', 'В три победа, в четыре обед.', 'О третій перемога, о четвертій обід.']],
        idle: [['Ma juhin eest. Teisest majast.', 'I lead from the front. From another building.', 'Я впереди. В другом здании.', 'Я попереду. В іншому будинку.'], ['Kaks sammu tagasi on ka liikumine.', 'Two steps back is still movement.', 'Два шага назад тоже движение.', 'Два кроки назад теж рух.']],
        aim: [['Kõik minu ette!', 'Everyone in front of me!', 'Все передо мной!', 'Усі переді мною!']],
        down: [['Kes nüüd mu kohvrit kannab?', 'Who will carry my suitcase now?', 'Кто теперь понесёт мой чемодан?', 'Хто тепер нестиме мою валізу?']],
        miss: [['Lasin selle meelega mööda.', 'I let that one pass on purpose.', 'Этот я пропустил нарочно.', 'Цей я пропустив навмисно.']],
        hurt: [['Au on terve. Püksid ei ole.', 'My honour is intact. My trousers are not.', 'Честь цела. Штаны нет.', 'Честь ціла. Штани ні.']],
        gloat: [['Medalid olid juba tellitud.', 'The medals were already ordered.', 'Медали уже были заказаны.', 'Медалі вже були замовлені.']],
        'by:basic': [['Koer murdis rinde läbi!', 'A dog has broken through the front!', 'Собака прорвала фронт!', 'Собака прорвав фронт!']],
        'by:heavy': [['Peitke tankid! Traktor tuli!', 'Hide the tanks! The tractor is here!', 'Прячьте танки! Трактор приехал!', 'Ховайте танки! Трактор приїхав!']],
        'by:split': [['Meid ründab salat!', 'We are under attack by a salad!', 'Нас атакует салат!', 'Нас атакує салат!']],
        'by:boost': [['Roosa lennuk? Seda õpikus ei olnud.', 'A pink plane? That was not in the textbook.', 'Розовый самолёт? В учебнике такого не было.', 'Рожевий літак? У підручнику такого не було.']],
        'by:bomb': [['Kes lubas neil vastu lüüa?', 'Who allowed them to hit back?', 'Кто им разрешил отвечать?', 'Хто їм дозволив відповідати?']]
      },
      'foe-4': {
        fall: [['Meie seisukoht muutus. Allapoole.', 'Our position has changed. Downwards.', 'Наша позиция изменилась. Вниз.', 'Наша позиція змінилася. Униз.']],
        near: [['See lendas üle meie huvide!', 'It flew right over our interests!', 'Он пролетел над нашими интересами!', 'Він пролетів над нашими інтересами!']],
        last: [['Olen kõigega nõus. Homseni.', 'I agree to everything. Until tomorrow.', 'Согласен на всё. До завтра.', 'Згоден на все. До завтра.'], ['Kellega ma nüüd läbi räägin?', 'Who do I negotiate with now?', 'С кем мне теперь вести переговоры?', 'З ким мені тепер вести переговори?']],
        start: [['Meie tingimus on lihtne: andke kõik.', 'Our terms are simple: give us everything.', 'Наше условие простое: отдайте всё.', 'Наша умова проста: віддайте все.']],
        idle: [['Olen solvunud. Ametlikult.', 'I am offended. Officially.', 'Я обижен. Официально.', 'Я ображений. Офіційно.'], ['Tulin rahu tooma. Jätsin selle koju.', 'I came to bring peace. I left it at home.', 'Приехал с миром. Забыл его дома.', 'Приїхав із миром. Забув його вдома.']],
        aim: [['Arutame enne laua kuju!', 'First let us discuss the shape of the table!', 'Сначала обсудим форму стола!', 'Спершу обговорімо форму столу!']],
        down: [['Avaldan muret. Väikest.', 'I express concern. A small one.', 'Выражаю озабоченность. Небольшую.', 'Висловлюю стурбованість. Невелику.']],
        miss: [['Võtan teie vabanduse vastu.', 'I accept your apology.', 'Принимаю ваши извинения.', 'Приймаю ваші вибачення.']],
        hurt: [['Seda protokollis ei olnud!', 'That was not in the protocol!', 'Этого в протоколе не было!', 'Цього в протоколі не було!']],
        gloat: [['Nüüd võib rääkida kompromissist.', 'Now we can talk about compromise.', 'Теперь можно и о компромиссе.', 'Тепер можна й про компроміс.']],
        'by:basic': [['Esitan koerale ametliku noodi!', 'I am sending the dog a formal protest!', 'Вручаю собаке ноту протеста!', 'Вручаю собаці ноту протесту!']],
        'by:heavy': [['Traktoril ei ole diplomaadi numbrit!', 'That tractor has no diplomatic plates!', 'У трактора нет дипломатических номеров!', 'У трактора немає дипломатичних номерів!']],
        'by:split': [['Palusin kohvi, mitte seemneid!', 'I asked for coffee, not seeds!', 'Я просил кофе, а не семечки!', 'Я просив каву, а не насіння!']],
        'by:boost': [['Flamingo rikkus õhuruumi ja mu ülikonna!', 'The flamingo violated our airspace and my suit!', 'Фламинго испортил и небо, и костюм!', 'Фламінго зіпсував і небо, і костюм!']],
        'by:bomb': [['Kas see oli teie vastus?', 'Was that your reply?', 'Это был ваш ответ?', 'Це була ваша відповідь?']]
      },
      'foe-5': {
        fall: [['Maa liigub! Arreteerige maa!', 'The ground is moving! Arrest the ground!', 'Земля движется! Арестуйте землю!', 'Земля рухається! Заарештуйте землю!']],
        near: [['Kes lubas sellel lennata?', 'Who allowed that to fly?', 'Кто разрешил этому летать?', 'Хто дозволив цьому літати?']],
        last: [['Miks keegi ei plaksuta?', 'Why is nobody clapping?', 'Почему никто не хлопает?', 'Чому ніхто не плескає?'], ['Üks pealik, null alluvat. Täiuslik riik.', 'One boss, zero people. A perfect state.', 'Один главный, ноль людей. Идеальная страна.', 'Один головний, нуль людей. Ідеальна країна.']],
        start: [['Ma olen noor. Juba väga kaua.', 'I am young. I have been for ages.', 'Я молод. Уже очень давно.', 'Я молодий. Уже дуже давно.']],
        idle: [['Rahvas armastab mind. Ma käskisin.', 'The people love me. I ordered it.', 'Народ меня любит. Я приказал.', 'Народ мене любить. Я наказав.'], ['Ajalugu kirjutan ma ise. Pliiatsiga.', 'I write history myself. In pencil.', 'Историю пишу я сам. Карандашом.', 'Історію пишу я сам. Олівцем.']],
        aim: [['Tooge teisik! Kiiresti!', 'Bring the body double! Quickly!', 'Двойника сюда! Быстро!', 'Двійника сюди! Швидко!']],
        down: [['Ta kukkus ise. Nagu alati.', 'He fell on his own. They always do.', 'Он сам упал. Как всегда.', 'Він сам упав. Як завжди.']],
        miss: [['Kuul sai aru, kes siin ülemus on.', 'The shot knows who is boss here.', 'Снаряд понял, кто тут главный.', 'Снаряд зрозумів, хто тут головний.']],
        hurt: [['Mul ei ole valus. Valu on keelatud.', 'I feel no pain. Pain is banned.', 'Мне не больно. Боль запрещена.', 'Мені не боляче. Біль заборонено.']],
        gloat: [['Võitsin ka need, kes ei mänginud.', 'I even beat those who did not play.', 'Я победил и тех, кто не играл.', 'Я переміг і тих, хто не грав.']],
        'by:basic': [['Koer vaatas mulle otsa. Ilma loata!', 'The dog looked at me. Without permission!', 'Собака посмотрела на меня. Без разрешения!', 'Собака подивився на мене. Без дозволу!']],
        'by:heavy': [['Kes andis talle traktori?', 'Who gave him a tractor?', 'Кто дал ему трактор?', 'Хто дав йому трактор?']],
        'by:split': [['Pange see seeme vangi!', 'Put that seed in prison!', 'Посадите это семечко! В тюрьму!', 'Посадіть цю насінину! До в\'язниці!']],
        'by:boost': [['Keelake roosa värv ära!', 'Ban the colour pink!', 'Запретите розовый цвет!', 'Забороніть рожевий колір!']],
        'by:bomb': [['Kes julges nii kõvasti plaksutada?', 'Who dared to clap that loudly?', 'Кто посмел так громко хлопать?', 'Хто посмів так голосно плескати?']]
      },
      'foe-6': {
        fall: [['Taevas läks kaugemale!', 'Heaven just got further away!', 'Небо стало дальше!', 'Небо стало далі!']],
        near: [['Tundsin tiivalööki!', 'I felt the beat of wings!', 'Я ощутил взмах крыла!', 'Я відчув помах крила!']],
        last: [['Annetuste kast jääb minu juurde!', 'The donation box stays with me!', 'Ящик для пожертвований останется у меня!', 'Скринька для пожертв лишиться в мене!'], ['Kogudus jäi täna väikeseks.', 'Small congregation today.', 'Сегодня прихожан маловато.', 'Сьогодні парафіян малувато.']],
        start: [['Taevasse pääseb, kui arve on makstud.', 'Heaven is open once the bill is paid.', 'В рай пускают после оплаты счёта.', 'До раю пускають після оплати рахунку.']],
        idle: [['Patud andeks. Kaardimakse sobib.', 'Sins forgiven. Cards accepted.', 'Грехи прощаю. Можно картой.', 'Гріхи відпускаю. Можна карткою.'], ['Vaesus on voorus. Teie oma.', 'Poverty is a virtue. Yours, that is.', 'Бедность добродетель. Ваша.', 'Бідність це чеснота. Ваша.']],
        aim: [['Kes mu õnnistuse ära kulutas?', 'Who used up my blessing?', 'Кто истратил моё благословение?', 'Хто витратив моє благословення?']],
        down: [['Ta on paremas kohas. Iga koht on parem.', 'He is in a better place. Anywhere is.', 'Он в лучшем месте. Любое лучше.', 'Він у кращому місці. Будь-яке краще.']],
        miss: [['Viiruk ajas kuuli segadusse.', 'The incense confused the shot.', 'Ладан сбил снаряд с толку.', 'Ладан збив снаряд із пантелику.']],
        hurt: [['Pühavett! Või midagi kangemat!', 'Holy water! Or something stronger!', 'Святой воды! Или покрепче!', 'Святої води! Або міцнішого!']],
        gloat: [['Võidu eest palun kümme protsenti.', 'Ten percent for the victory, please.', 'За победу прошу десять процентов.', 'За перемогу прошу десять відсотків.']],
        'by:basic': [['Paha koer! Kohe pihile!', 'Bad dog! Confess at once!', 'Плохая собака! Быстро на исповедь!', 'Поганий собака! Швидко на сповідь!']],
        'by:heavy': [['Traktor sõitis mu palvest üle!', 'The tractor ran over my prayer!', 'Трактор переехал мою молитву!', 'Трактор переїхав мою молитву!']],
        'by:split': [['Külva, aga mitte minu peale!', 'Sow, but not on me!', 'Сей, но не на меня!', 'Сій, але не на мене!']],
        'by:boost': [['Ingel? Miks ta roosa on?', 'An angel? Why is it pink?', 'Ангел? Почему он розовый?', 'Янгол? Чому він рожевий?']],
        'by:bomb': [['See ei olnud kirikukell.', 'That was not the church bell.', 'Это был не колокол.', 'Це був не дзвін.']]
      },
      'foe-7': {
        fall: [['Vundament ei olnud minu lepingus!', 'Foundations were not in my contract!', 'Фундамента в моём контракте не было!', 'Фундаменту в моєму контракті не було!']],
        near: [['Palun hoidke minust kaks meetrit eemale!', 'Please stay two metres away from me!', 'Держитесь от меня в двух метрах!', 'Тримайтеся від мене за два метри!']],
        last: [['Kes nüüd mu arve maksab?', 'Who pays my bill now?', 'Кто теперь оплатит мой счёт?', 'Хто тепер оплатить мій рахунок?'], ['Ma ei tunne siin kedagi.', 'I do not know anyone here.', 'Я здесь никого не знаю.', 'Я тут нікого не знаю.']],
        start: [['Olen sõltumatu. Ärge küsige, kes maksab.', 'I am independent. Do not ask who pays.', 'Я независим. Не спрашивайте, кто платит.', 'Я незалежний. Не питайте, хто платить.']],
        idle: [['Vaikimine maksab topelt.', 'My silence costs double.', 'Молчание стоит вдвойне.', 'Мовчання коштує вдвічі.'], ['Kodus arvatakse, et ma olen spaas.', 'At home they think I am at a spa.', 'Дома думают, что я в спа.', 'Удома думають, що я в спа.']],
        aim: [['Sihi teda, temal on väiksem palk!', 'Aim at him, he earns less!', 'Целься в него, у него зарплата меньше!', 'Цілься в нього, у нього менша платня!']],
        down: [['Kas tema osa makstakse nüüd mulle?', 'Do I get his share now?', 'Его доля теперь моя?', 'Його частка тепер моя?']],
        miss: [['Mööda. See nõuanne maksis tuhat.', 'Missed. That advice cost a thousand.', 'Мимо. Этот совет стоил тысячу.', 'Мимо. Ця порада коштувала тисячу.']],
        hurt: [['Lisan selle arvele.', 'I will add that to the bill.', 'Добавлю это в счёт.', 'Додам це до рахунку.']],
        gloat: [['Seda ma soovitasingi. Vist.', 'Just as I advised. I think.', 'Это я и советовал. Кажется.', 'Це я й радив. Здається.']],
        'by:basic': [['Võtke koer ära, mu ülikond!', 'Get the dog off my suit!', 'Уберите собаку, мой костюм!', 'Приберіть собаку, мій костюм!']],
        'by:heavy': [['Ma nõustan torusid, mitte traktoreid!', 'I advise on pipes, not tractors!', 'Я советник по трубам, не по тракторам!', 'Я радник із труб, а не з тракторів!']],
        'by:split': [['Kas seemnest saab õli? Räägime edasi.', 'Is there oil in that seed? Let us talk.', 'Из семечка делают масло? Поговорим.', 'З насіння роблять олію? Поговорімо.']],
        'by:boost': [['Leping ei kata mune!', 'My contract does not cover eggs!', 'Яйца в контракте не указаны!', 'Яйця в контракті не вказані!']],
        'by:bomb': [['Kui see oli gaas, siis saadan arve.', 'If that was gas, I am sending a bill.', 'Если это был газ, пришлю счёт.', 'Якщо це був газ, надішлю рахунок.']]
      },
      'foe-8': {
        fall: [['Kes mu mati ära viis?', 'Who took my mat?', 'Кто унёс мой мат?', 'Хто забрав мій мат?']],
        near: [['Kas see trikk oli kokku lepitud?', 'Did we agree on this stunt?', 'Мы договаривались об этом трюке?', 'Ми домовлялися про цей трюк?']],
        last: [['Kõik teised olid kõrvalosad.', 'Everyone else was a supporting role.', 'Все остальные были на вторых ролях.', 'Усі інші були на других ролях.'], ['Kus mu tekst on?', 'Where are my lines?', 'Где мой текст?', 'Де мій текст?']],
        start: [['Ma võidan üksi. Kui keegi tooli toob.', 'I will win alone. If someone brings a chair.', 'Справлюсь один. Если принесут стул.', 'Впораюся сам. Якщо принесуть стілець.']],
        idle: [['Löön nii kiiresti, et keegi ei näe.', 'I strike so fast that nobody sees it.', 'Бью так быстро, что никто не видит.', 'Б\'ю так швидко, що ніхто не бачить.'], ['Viimane trenn oli eelmisel sajandil.', 'My last workout was last century.', 'Последняя тренировка была в прошлом веке.', 'Останнє тренування було минулого століття.']],
        aim: [['Oota! Kaamera ei käi veel!', 'Wait! The camera is not rolling!', 'Стой! Камера ещё не снимает!', 'Стій! Камера ще не знімає!']],
        down: [['Hästi kukkus. Võtan ta oma filmi.', 'Nice fall. I will cast him.', 'Хорошо упал. Возьму в свой фильм.', 'Гарно впав. Візьму у свій фільм.']],
        miss: [['Kuul kartis mu patsi.', 'The shot was scared of my ponytail.', 'Снаряд испугался моего хвостика.', 'Снаряд злякався мого хвостика.']],
        hurt: [['Grimm! Kohe siia!', 'Make-up! Over here, now!', 'Грим! Срочно!', 'Грим! Негайно!']],
        gloat: [['Minu nimi lõputiitritesse, suurelt.', 'My name in the credits, in big letters.', 'Моё имя в титры, крупно.', 'Моє ім\'я в титри, великими.']],
        'by:basic': [['Mängisin kord koeraga. Koer sai auhinna.', 'I once acted with a dog. The dog got the award.', 'Снимался я с собакой. Приз дали собаке.', 'Знімався я із собакою. Приз дали собаці.']],
        'by:heavy': [['Traktorit stsenaariumis ei olnud!', 'There was no tractor in the script!', 'Трактора в сценарии не было!', 'Трактора в сценарії не було!']],
        'by:split': [['Popkorn tuleb pärast filmi!', 'Popcorn comes after the film!', 'Попкорн после фильма!', 'Попкорн після фільму!']],
        'by:boost': [['Kes lubas linnu võtteplatsile?', 'Who let a bird on set?', 'Кто пустил птицу на площадку?', 'Хто пустив птаха на майданчик?']],
        'by:bomb': [['Plahvatusest kõnnin ma eemale. Aeglaselt.', 'I walk away from explosions. Slowly.', 'От взрывов я ухожу. Медленно.', 'Від вибухів я йду. Повільно.']]
      },
      'foe-9': {
        last: [['Kogu supp on minu!', 'All the soup is mine!', 'Весь суп мой!', 'Увесь суп мій!'], ['Kõik läksid koju. Ja mina?', 'Everyone went home. What about me?', 'Все ушли домой. А я?', 'Усі пішли додому. А я?'], ['Kellele ma nüüd alistun?', 'Who do I surrender to?', 'Кому мне теперь сдаваться?', 'Кому мені тепер здаватися?']],
        start: [['Öeldi, et siin on spordilaager.', 'They said this was a sports camp.', 'Сказали, что тут спортлагерь.', 'Сказали, що тут спорттабір.'], ['Reklaamis oli palk suurem.', 'The advert promised better pay.', 'В рекламе зарплата была больше.', 'У рекламі платня була більша.']],
        near: [['Kas see oli mulle?', 'Was that for me?', 'Это было мне?', 'Це було мені?'], ['Kiivris oli see auk juba enne!', 'My helmet already had that hole!', 'Эта дырка в каске была и раньше!', 'Ця дірка в касці була й раніше!']],
        fall: [['Kodus kukkus ainult riiul.', 'At home only the shelf used to fall.', 'Дома падала только полка.', 'Удома падала тільки полиця.'], ['Kes selle maja ehitas?', 'Who built this house?', 'Кто строил этот дом?', 'Хто будував цей дім?']],
        idle: [['Varustus saabus. Üks kinnas.', 'Supplies arrived. One glove.', 'Снабжение пришло. Одна варежка.', 'Постачання прийшло. Одна рукавиця.'], ['Kiivri peal on kiri: ainult lastele.', 'My helmet says: for children only.', 'На каске написано: только для детей.', 'На касці написано: лише для дітей.'], ['Kindral lubas kohe järele tulla.', 'The general promised to be right behind us.', 'Генерал обещал сразу подойти.', 'Генерал обіцяв одразу підійти.'], ['Ma õppisin tegelikult kokaks.', 'I actually trained as a cook.', 'Я вообще-то на повара учился.', 'Я взагалі-то на кухаря вчився.']],
        aim: [['Sihi kindralit! Ta on laiem!', 'Aim at the general! He is wider!', 'Целься в генерала! Он шире!', 'Цілься в генерала! Він ширший!'], ['Ma olen ainult asendaja!', 'I am only a stand-in!', 'Я только на замене!', 'Я тільки на заміні!']],
        down: [['Tema supp on nüüd minu.', 'His soup is mine now.', 'Его суп теперь мой.', 'Його суп тепер мій.'], ['Tema sai vähemalt siit minema.', 'At least he got out of here.', 'Он хотя бы отсюда выбрался.', 'Він хоча б звідси вибрався.']],
        miss: [['Mööda! Kas ma saan nüüd medali?', 'Missed! Do I get a medal now?', 'Мимо! Мне теперь дадут медаль?', 'Мимо! Мені тепер дадуть медаль?']],
        hurt: [['Plaaster on otsas. Anti teipi.', 'No plasters left. They gave me tape.', 'Пластырь кончился. Дали скотч.', 'Пластир скінчився. Дали скотч.']],
        gloat: [['Võitsime? Kas siis saab koju?', 'We won? Can I go home then?', 'Победили? Тогда можно домой?', 'Перемогли? Тоді можна додому?']],
        'by:basic': [['See koer naerab minu üle!', 'That dog is laughing at me!', 'Эта собака надо мной смеётся!', 'Цей собака з мене сміється!']],
        'by:heavy': [['Traktor! Kas sa viid mu koju?', 'Tractor! Can you take me home?', 'Трактор! Отвезёшь меня домой?', 'Тракторе! Відвезеш мене додому?']],
        'by:split': [['Täna esimene söök!', 'First meal of the day!', 'Первая еда за день!', 'Перша їжа за день!']],
        'by:boost': [['Ema, mind tabas flamingo.', 'Mum, I was hit by a flamingo.', 'Мам, в меня попал фламинго.', 'Мамо, в мене влучив фламінго.']],
        'by:bomb': [['Kas nüüd võib koju minna?', 'Can I go home now?', 'Теперь можно домой?', 'Тепер можна додому?']]
      }
    },
    // juurde telerile, valjuhääldile, plahvatanud tünnile ja meie kuulidele
    lisa: {
      tv: [['bensiini on küll, järjekord on lihtsalt populaarne', 'there is plenty of petrol, queues are just popular', 'бензин есть, очереди просто популярны', 'бензин є, черги просто популярні'], ['internet puhkab, puhake teie ka', 'the internet is resting, so should you', 'интернет отдыхает, отдыхайте и вы', 'інтернет відпочиває, відпочивайте й ви'], ['lennujaam on kinni liiga hea ilma tõttu', 'airport closed due to excellent weather', 'аэропорт закрыт из-за слишком хорошей погоды', 'аеропорт закрито через надто гарну погоду'], ['hinnad ei tõuse, need lendavad', 'prices are not rising, they are flying', 'цены не растут, они летят', 'ціни не зростають, вони летять'], ['flamingosid ei ole olemas', 'flamingos do not exist', 'фламинго не существует', 'фламінго не існує'], ['kõik küsimused on vastatud, küsijaid enam pole', 'all questions answered, nobody left to ask', 'на все вопросы ответили, спрашивать некому', 'на всі запитання відповіли, питати нікому']],
      speaker: [['BENSIINI ON KÜLL! ÄRGE TULGE!', 'WE HAVE PETROL! DO NOT COME!', 'БЕНЗИН ЕСТЬ! НЕ ПРИЕЗЖАЙТЕ!', 'БЕНЗИН Є! НЕ ПРИЇЖДЖАЙТЕ!'], ['INTERNETTI EI OLE TEIL VAJA!', 'YOU DO NOT NEED THE INTERNET!', 'ИНТЕРНЕТ ВАМ НЕ НУЖЕН!', 'ІНТЕРНЕТ ВАМ НЕ ПОТРІБЕН!'], ['RÕÕMUSTAGE KÄSU PEALE!', 'BE HAPPY ON COMMAND!', 'РАДУЙТЕСЬ ПО КОМАНДЕ!', 'РАДІЙТЕ ЗА КОМАНДОЮ!']],
      boom: [['Nüüd on tankla tühi!', 'Now the petrol station is empty!', 'Теперь заправка пуста!', 'Тепер заправка порожня!'], ['Kütus sai otsa. Kiiresti!', 'We ran out of fuel. Quickly!', 'Топливо кончилось. Быстро!', 'Пальне скінчилося. Швидко!']],
      launch: { basic: [['Kes on hea poiss? Mina!', 'Who is a good boy? Me!', 'Кто хороший мальчик? Я!', 'Хто хороший хлопчик? Я!']], heavy: [['Kus te tanki hoiate?', 'Where do you keep the tank?', 'Где у вас тут танк?', 'Де у вас тут танк?']], split: [['Kasvan otse müürist läbi!', 'I will grow right through the wall!', 'Прорасту прямо сквозь стену!', 'Проросту просто крізь стіну!']], boost: [['Munapühad tulid varem!', 'Easter came early!', 'Пасха пришла раньше!', 'Великдень прийшов раніше!']], bomb: [['Ma olen täiesti rahulik!', 'I am perfectly calm!', 'Я абсолютно спокойна!', 'Я абсолютно спокійна!']] }
    }
  };
  // tõlked sõnastikku; lause asemele jääb eestikeelne võti
  var D = window.SlingI18n && window.SlingI18n.dict;
  (function walk(o) {
    if (Array.isArray(o) && o.length === 4 && o.every(function (x) { return typeof x === 'string'; })) { if (D && !D[o[0]]) D[o[0]] = o.slice(1); return o[0]; }
    if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { o[k] = walk(o[k]); });
    return o;
  })(J);
  window.SlingJutt = J;
})();
