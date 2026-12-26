/**
 * Alya's Theatre: seven days of speaking, no choices to tap. After a change run `npm run voices`.
 * [brackets] in a script line = the words that disappear first.
 */
export type Voice = 'en' | 'alya' | 'tr' | 'mia' | 'leo' | 'gran' | 'momo' | 'cook'
export interface Line {
  en: string
  tr: string
}
const registry = new Map<string, { voice: Voice; text: string }>()
/** English words inside a Turkish line: invisible marks, so the English voice reads them */
export const E = (en: string) => '\u2068' + en + '\u2069'
export const segments = (text: string): { voice: Voice; text: string }[] =>
  text
    .split(/(\u2068[^\u2069]*\u2069)/)
    .map((p) => (p.startsWith('\u2068') ? { voice: 'en' as Voice, text: p.slice(1, -1).trim() } : { voice: 'tr' as Voice, text: p.replace(/^[\s:.,;!?…-]+|[\s:;,-]+$/g, '').trim() }))
    .filter((x) => /[\p{L}\d]/u.test(x.text))
export const reg = (voice: Voice, text: string) => {
  if (voice === 'tr' && text.includes('\u2068')) segments(text).forEach((g) => registry.set(`${g.voice}|${g.text}`, g))
  else registry.set(`${voice}|${text}`, { voice, text })
  return text
}
export const allLines = () => [...registry.values()]
export const plain = (s: string) => s.replace(/[[\]]/g, '')
/** said by Alya's model voice */
const A = (en: string, tr: string): Line => (reg('alya', plain(en)), { en, tr })
/** asked by the teacher */
const T = (en: string, tr: string): Line => (reg('en', en), { en, tr })

export interface Vanish extends Line {
  pic: string
}
const V = (pic: string, en: string, tr: string): Vanish => ({ pic, ...A(en, tr) })
/** she fills the sentence with her own life; pics = ideas */
export interface Mine {
  frame: string
  ask: string
  pics: string[]
  ex: Line
  /** shown for the second sentence, so the example is a different one */
  ex2: Line
}
const M = (frame: string, ask: string, pics: string[], ex: Line, ex2: Line): Mine => ({ frame, ask: reg('tr', ask), pics, ex, ex2 })
export interface Item {
  k: string
  /** middle, in % of the width; b = distance from the floor, h = height, both in % of the height */
  x: number
  h: number
  b?: number
  label?: string
}
export interface Scene {
  bg: string
  items: Item[]
  /** questions that give her an idea */
  ideas: Line[]
  model: Line[]
}
export interface QA {
  q: Line
  model: Line
  /** two answers that do not fit the question */
  wrong: [string, string]
}
const Q = (q: Line, model: Line, w1: string, w2: string): QA => ({ q, model, wrong: [w1, w2] })
export type Who = 'alya' | 'mia' | 'leo' | 'gran' | 'momo' | 'cook'
export interface Turn extends Line {
  who: Who
  pic: string
  /** Alya's lines: what to say, in Turkish, for the rehearsal without the script */
  cue?: string
}
const P = (who: Who, pic: string, en: string, tr: string): Turn => (reg(who, en), { who, pic, en, tr })
const Me = (pic: string, en: string, tr: string, cue: string): Turn => ({ who: 'alya', pic, ...A(en, tr), cue: reg('tr', cue) })
export interface Day {
  n: number
  title: string
  tr: string
  pic: string
  shadow: Line[]
  vanish: Vanish[]
  mine: Mine[]
  scene: Scene
  qa: QA[]
  play: { title: string; tr: string; bg: string; turns: Turn[] }
}

const PARK: Scene = {
  bg: 'bg/oyun-parki-yatay',
  items: [
    { k: 'obj/kite', x: 20, h: 26, b: 60 },
    { k: 'friend/mia-apple', x: 27, h: 50, b: 8 },
    { k: 'alya/happy', x: 48, h: 54, b: 5 },
    { k: 'friend/leo-sandwich', x: 69, h: 52, b: 8 },
    { k: 'cat/sit', x: 86, h: 26, b: 5 },
  ],
  ideas: [T('Where are they?', 'Neredeler?'), T('Who can you see?', 'Kimleri görüyorsun?'), T('What have they got?', 'Ellerinde ne var?'), T('What colour is the cat?', 'Kedi ne renk?'), T('How do they feel?', 'Nasıl hissediyorlar?')],
  model: [A('I can see a park.', 'Bir park görüyorum.'), A('Mia has got an apple.', 'Mia’nın bir elması var.'), A('Leo has got a sandwich.', 'Leo’nun bir sandviçi var.'), A('The cat is orange and white.', 'Kedi turuncu ve beyaz.'), A('They are happy.', 'Onlar mutlu.')],
}

export const DAYS: Day[] = [
  {
    n: 1,
    title: "Hello, it's me!",
    tr: 'Merhaba, bu benim!',
    pic: 'alya/wave',
    shadow: [
      A('Hello! My name is Alya.', 'Merhaba! Benim adım Alya.'),
      A("I'm seven years old.", 'Yedi yaşındayım.'),
      A('Nice to meet you!', 'Tanıştığımıza memnun oldum!'),
      A('My favourite colour is lilac.', 'En sevdiğim renk lila.'),
      A("I've got pink glasses.", 'Pembe gözlüğüm var.'),
      A('I like tennis and volleyball.', 'Tenis ve voleybol severim.'),
      A('What about you?', 'Ya sen?'),
      A('Let me think…', 'Bir düşüneyim…'),
    ],
    vanish: [
      V('alya/wave', 'My [name] is Alya.', 'Benim adım Alya.'),
      V('alya/i', "I'm seven [years] [old].", 'Yedi yaşındayım.'),
      V('obj/bag', 'My [favourite] [colour] is lilac.', 'En sevdiğim renk lila.'),
      V('alya/my-glasses', "I've [got] pink [glasses].", 'Pembe gözlüğüm var.'),
      V('act/football', 'I [like] football, but my favourite [sport] is tennis.', 'Futbol severim ama en sevdiğim spor tenis.'),
    ],
    mine: [
      M('My favourite colour is …', 'En sevdiğin renk ne?', ['obj/bag', 'obj/backpack', 'obj/orange-ball'], A('My favourite colour is lilac.', 'En sevdiğim renk lila.'), A('My favourite colour is purple.', 'En sevdiğim renk mor.')),
      M('I like …', 'Neleri seversin?', ['act/swim', 'food/cake', 'cat/sit'], A('I like swimming and cakes.', 'Yüzmeyi ve pastayı severim.'), A('I like cats and my bike.', 'Kedileri ve bisikletimi severim.')),
      M("I don't like …", 'Neleri sevmezsin?', ['fv/onions', 'animal/spider', 'fv/mushrooms'], A("I don't like onions.", 'Soğan sevmem.'), A("I don't like spiders.", 'Örümcek sevmem.')),
      M("I've got …", 'Neyin var?', ['obj/kite', 'act/bike', 'obj/book'], A("I've got a bike and a kite.", 'Bir bisikletim ve bir uçurtmam var.'), A("I've got a new book.", 'Yeni bir kitabım var.')),
    ],
    scene: PARK,
    qa: [
      Q(T("What's your name?", 'Adın ne?'), A("My name is Alya. What's your name?", 'Adım Alya. Senin adın ne?'), "I'm seven years old.", "My name is Mia's bag."),
      Q(T('How old are you?', 'Kaç yaşındasın?'), A("I'm seven years old. How old are you?", 'Yedi yaşındayım. Sen kaç yaşındasın?'), 'My name is Alya.', 'I like seven apples.'),
      Q(T("What's your favourite colour?", 'En sevdiğin renk ne?'), A('My favourite colour is lilac. My bag is lilac.', 'En sevdiğim renk lila. Çantam lila.'), "I'm fine, thank you.", "It's under the table."),
      Q(T('Do you like tennis?', 'Tenis sever misin?'), A("Yes, I do. It's my favourite sport.", 'Evet, severim. En sevdiğim spor.'), "No, it isn't. It's a ball.", "I'm seven years old."),
      Q(T('How are you today?', 'Bugün nasılsın?'), A("I'm very happy today. How are you?", 'Bugün çok mutluyum. Sen nasılsın?'), 'On Sundays I visit my grandma.', 'My name is Alya.'),
    ],
    play: {
      title: 'A New Friend',
      tr: 'Yeni Bir Arkadaş',
      bg: 'bg/oyun-parki-yatay',
      turns: [
        P('mia', 'mia/wave', "Hello! What's your name?", 'Merhaba! Adın ne?'),
        Me('alya/wave', "Hello! My name is Alya. What's your name?", 'Merhaba! Adım Alya. Senin adın ne?', 'Selam ver, adını söyle. Sonra onun adını sor.'),
        P('mia', 'mia/talk', "I'm Mia. Nice to meet you! How old are you?", 'Ben Mia. Memnun oldum! Kaç yaşındasın?'),
        Me('alya/talk', "Nice to meet you, Mia! I'm seven.", 'Memnun oldum Mia! Yedi yaşındayım.', 'Memnun olduğunu söyle. Sonra yaşını söyle.'),
        P('mia', 'mia/happy', "I'm seven too! Do you like tennis?", 'Ben de yedi yaşındayım! Tenis sever misin?'),
        Me('alya/happy', 'Yes, I do! My favourite sport is tennis.', 'Evet, severim! En sevdiğim spor tenis.', 'Evet, severim de. En sevdiğin sporu söyle.'),
        P('mia', 'mia/think', 'Great! Have you got a ball?', 'Harika! Topun var mı?'),
        Me('alya/please', 'Yes, I have. Here you are!', 'Evet, var. Buyur!', 'Evet, var de. Topu ona ver.'),
        P('mia', 'mia/happy', "Thank you! Let's play!", 'Teşekkürler! Hadi oynayalım!'),
        Me('alya/jump', "Yippee! Let's play!", 'Yaşasın! Hadi oynayalım!', 'Çok sevin ve hadi oynayalım de.'),
      ],
    },
  },
  {
    n: 2,
    title: 'My Family',
    tr: 'Benim Ailem',
    pic: 'fam/grandma',
    shadow: [
      A('This is my family.', 'Bu benim ailem.'),
      A('This is my mum. Her hair is brown.', 'Bu benim annem. Saçı kahverengi.'),
      A('My grandpa has got glasses.', 'Dedemin gözlüğü var.'),
      A('I visit my grandma on Sundays.', 'Pazar günleri anneannemi ziyaret ederim.'),
      A('My best friend is Mia.', 'En iyi arkadaşım Mia.'),
      A("She's seven years old.", 'O yedi yaşında.'),
      A("He's my friend. His name is Leo.", 'O benim arkadaşım. Adı Leo.'),
      A('I love my family!', 'Ailemi seviyorum!'),
    ],
    vanish: [
      V('family/mum', '[This] is my [mum].', 'Bu benim annem.'),
      V('family/grandpa', 'My [grandpa] has got [glasses].', 'Dedemin gözlüğü var.'),
      V('fam/grandma', 'I [visit] my grandma [on] Sundays.', 'Pazar günleri anneannemi ziyaret ederim.'),
      V('mia/idle', 'My [best] [friend] is Mia.', 'En iyi arkadaşım Mia.'),
      V('leo/idle', "[He's] my friend. [His] name is Leo.", 'O benim arkadaşım. Adı Leo.'),
    ],
    mine: [
      M('This is my …', 'Ailenden birini tanıt.', ['family/mum', 'family/dad', 'family/grandma'], A("This is my mum. She's happy.", 'Bu benim annem. O mutlu.'), A("This is my dad. He's very tall.", 'Bu benim babam. Çok uzun boylu.')),
      M('My best friend is …', 'En iyi arkadaşın kim?', ['mia/idle', 'leo/idle', 'scene/we'], A("My best friend is Mia. She's funny.", 'En iyi arkadaşım Mia. O komik.'), A('My best friend is Leo. He likes football.', 'En iyi arkadaşım Leo. Futbol sever.')),
      M('My mum likes …', 'Annen neyi sever?', ['fv/pears', 'food/cake', 'cat/sit'], A('My mum likes pears.', 'Annem armut sever.'), A('My mum likes cakes.', 'Annem pasta sever.')),
      M('I love my … because …', 'Kimi seviyorsun? Neden?', ['family/grandpa', 'fam/grandma', 'family/dad'], A("I love my grandma because she's funny.", 'Anneannemi seviyorum çünkü o komik.'), A("I love my grandpa because he's kind.", 'Dedemi seviyorum çünkü o nazik.')),
    ],
    scene: {
      bg: 'bg/mutfak-yatay',
      items: [
        { k: 'family/grandpa', x: 22, h: 60, b: 4 },
        { k: 'family/grandma', x: 37, h: 57, b: 4 },
        { k: 'alya/happy', x: 53, h: 46, b: 2 },
        { k: 'family/mum', x: 69, h: 64, b: 4 },
        { k: 'family/dad', x: 83, h: 66, b: 4 },
      ],
      ideas: [T('Where are they?', 'Neredeler?'), T("Who's this?", 'Bu kim?'), T('Is Grandpa old or young?', 'Dede yaşlı mı, genç mi?'), T('What colour is it?', 'Ne renk?'), T('How do they feel?', 'Nasıl hissediyorlar?')],
      model: [A('This is my family.', 'Bu benim ailem.'), A('We are in the kitchen.', 'Mutfaktayız.'), A('My grandpa is old.', 'Dedem yaşlı.'), A("Mum's shirt is purple.", 'Annemin gömleği mor.'), A('We are happy.', 'Biz mutluyuz.')],
    },
    qa: [
      Q(T("Who's your best friend?", 'En iyi arkadaşın kim?'), A("My best friend is Mia. She's seven.", 'En iyi arkadaşım Mia. Yedi yaşında.'), 'I like pizza and cakes.', "It's on the table."),
      Q(T('Have you got a brother or a sister?', 'Erkek ya da kız kardeşin var mı?'), A("No, I haven't. I've got a cat!", 'Hayır, yok. Bir kedim var!'), "Yes, I am. I'm hungry.", 'My bag is lilac.'),
      Q(T("What's your mum's name?", 'Annenin adı ne?'), A('Her name is Ayşe. I love my mum.', 'Adı Ayşe. Annemi seviyorum.'), "I'm seven years old.", 'She likes swimming on Mondays.'),
      Q(T('When do you visit your grandma?', 'Anneanneni ne zaman ziyaret edersin?'), A('I visit my grandma on Sundays. We eat cake.', 'Pazar günleri ziyaret ederim. Pasta yeriz.'), 'I visit my school.', "Yes, it is. It's a kite."),
      Q(T('Is your dad funny?', 'Baban komik mi?'), A("Yes, he is. He's very funny.", 'Evet, öyle. Çok komik.'), "No, I haven't got a pen.", "He's under the bed."),
    ],
    play: {
      title: 'Grandma Is Here!',
      tr: 'Anneannem Geldi!',
      bg: 'bg/mutfak-yatay',
      turns: [
        P('gran', 'family/grandma', 'Hello, my dear! How are you today?', 'Merhaba canım! Bugün nasılsın?'),
        Me('alya/happy', "Hello, Grandma! I'm very happy. How are you?", 'Merhaba anneanne! Çok mutluyum. Sen nasılsın?', 'Selam ver, çok mutlu olduğunu söyle. Onun nasıl olduğunu sor.'),
        P('gran', 'family/grandma', "I'm fine, thank you. Who's your best friend?", 'İyiyim, teşekkürler. En iyi arkadaşın kim?'),
        Me('alya/talk', "My best friend is Mia. She's seven.", 'En iyi arkadaşım Mia. Yedi yaşında.', 'En iyi arkadaşının adını ve yaşını söyle.'),
        P('gran', 'family/grandma', 'Has she got a brother?', 'Erkek kardeşi var mı?'),
        Me('alya/point', 'Yes, she has. His name is Leo.', 'Evet, var. Adı Leo.', 'Evet, var de. Onun adını söyle: Leo.'),
        P('gran', 'family/grandma', 'Very nice! Are you hungry?', 'Çok güzel! Acıktın mı?'),
        Me('alya/please', 'Yes, I am. Can I have some cake, please?', 'Evet, acıktım. Biraz pasta alabilir miyim, lütfen?', 'Evet, acıktım de. Kibarca biraz pasta iste.'),
        P('gran', 'family/grandma', 'Here you are, my dear.', 'Buyur canım.'),
        Me('alya/jump', 'Thank you, Grandma! I love you!', 'Teşekkürler anneanne! Seni seviyorum!', 'Teşekkür et ve onu sevdiğini söyle.'),
      ],
    },
  },
  {
    n: 3,
    title: 'At the Café',
    tr: 'Kafede',
    pic: 'cook/here',
    shadow: [
      A("I'm hungry. Let's eat!", 'Acıktım. Hadi yiyelim!'),
      A('Can I have a sandwich, please?', 'Bir sandviç alabilir miyim, lütfen?'),
      A('Have you got any juice?', 'Hiç meyve suyunuz var mı?'),
      A('I like carrots, but I don’t like onions.', 'Havuç severim ama soğan sevmem.'),
      A('My favourite food is pizza.', 'En sevdiğim yemek pizza.'),
      A("I'm thirsty. Can I have some water?", 'Susadım. Biraz su alabilir miyim?'),
      A("It's yummy!", 'Çok lezzetli!'),
      A('How do you say this in English?', 'Buna İngilizcede ne denir?'),
    ],
    vanish: [
      V('food/sandwich', '[Can] I [have] a sandwich, please?', 'Bir sandviç alabilir miyim, lütfen?'),
      V('obj/juice', 'Have you [got] [any] juice?', 'Hiç meyve suyunuz var mı?'),
      V('food/pizza', 'My [favourite] [food] is pizza.', 'En sevdiğim yemek pizza.'),
      V('food/carrots', 'I [like] carrots, but I [don’t] like onions.', 'Havuç severim ama soğan sevmem.'),
      V('alya/thirsty', "I'm [thirsty]. Can I have some [water]?", 'Susadım. Biraz su alabilir miyim?'),
    ],
    mine: [
      M('My favourite food is …', 'En sevdiğin yemek ne?', ['food/pizza', 'food/chicken', 'food/cake'], A('My favourite food is chicken.', 'En sevdiğim yemek tavuk.'), A('My favourite food is cake.', 'En sevdiğim yemek pasta.')),
      M('Can I have …, please?', 'Kafede ne istersin?', ['food/sandwich', 'obj/milk', 'food/apple'], A('Can I have some milk, please?', 'Biraz süt alabilir miyim, lütfen?'), A('Can I have a cheese sandwich, please?', 'Peynirli bir sandviç alabilir miyim, lütfen?')),
      M('I like …, but I don’t like …', 'Neyi sever, neyi sevmezsin?', ['food/banana', 'food/peas', 'fv/mushrooms'], A('I like bananas, but I don’t like peas.', 'Muz severim ama bezelye sevmem.'), A("I like apples, but I don't like mushrooms.", 'Elma severim ama mantar sevmem.')),
      M("In my lunchbox, I've got …", 'Beslenme çantanda ne var?', ['lunch/open', 'food/apple', 'food/sandwich'], A("In my lunchbox, I've got a sandwich and an apple.", 'Beslenme çantamda bir sandviç ve bir elma var.'), A("In my lunchbox, I've got a banana and some juice.", 'Beslenme çantamda bir muz ve biraz meyve suyu var.')),
    ],
    scene: {
      bg: 'bg/pazar-yatay',
      items: [
        { k: 'friend/mia-banana', x: 38, h: 58, b: 4 },
        { k: 'alya/please', x: 53, h: 60, b: 2 },
        { k: 'cook/here', x: 68, h: 68, b: 4 },
      ],
      ideas: [T('Where are they?', 'Neredeler?'), T('What fruit can you see?', 'Hangi meyveleri görüyorsun?'), T('What colour are the tomatoes?', 'Domatesler ne renk?'), T('What has Mia got?', 'Mia’da ne var?'), T('What do you like?', 'Sen neyi seversin?')],
      model: [A('I can see fruit and vegetables.', 'Meyve ve sebze görüyorum.'), A('The tomatoes are red.', 'Domatesler kırmızı.'), A('Mia has got a banana.', 'Mia’nın bir muzu var.'), A('I like oranges.', 'Portakal severim.'), A("I don't like onions.", 'Soğan sevmem.')],
    },
    qa: [
      Q(T("What's your favourite food?", 'En sevdiğin yemek ne?'), A("My favourite food is pizza. It's yummy!", 'En sevdiğim yemek pizza. Çok lezzetli!'), 'My favourite colour is pizza.', "I'm seven years old."),
      Q(T('Do you like vegetables?', 'Sebze sever misin?'), A("Yes, I do. I like carrots, but I don't like onions.", 'Evet, severim. Havuç severim ama soğan sevmem.'), "No, it isn't. It's a box.", 'I go swimming on Mondays.'),
      Q(T("What's in your lunchbox?", 'Beslenme çantanda ne var?'), A("I've got a sandwich and some juice.", 'Bir sandviçim ve biraz meyve suyum var.'), "I've got a bike in the park.", "She's my grandma."),
      Q(T('Are you thirsty?', 'Susadın mı?'), A('Yes, I am. Can I have some water, please?', 'Evet, susadım. Biraz su alabilir miyim, lütfen?'), 'Yes, I can. I can swim.', "No, it's my ball."),
      Q(T('Where do pears grow?', 'Armutlar nerede yetişir?'), A('Pears grow on trees. I like pears.', 'Armutlar ağaçta yetişir. Armut severim.'), 'Pears are in my glasses.', 'I like my school.'),
    ],
    play: {
      title: 'Lunch, Please!',
      tr: 'Öğle Yemeği Lütfen!',
      bg: 'bg/kafe-yatay',
      turns: [
        P('cook', 'cook/think', 'Hello! What would you like?', 'Merhaba! Ne istersin?'),
        Me('alya/please', 'Hello! Can I have a cheese sandwich, please?', 'Merhaba! Peynirli sandviç alabilir miyim, lütfen?', 'Selam ver ve kibarca peynirli sandviç iste.'),
        P('cook', 'cook/here', 'Here you are. Do you like carrots?', 'Buyur. Havuç sever misin?'),
        Me('alya/talk', "No, I don't. I like peas.", 'Hayır, sevmem. Bezelye severim.', 'Hayır, sevmem de. Bezelye sevdiğini söyle.'),
        P('cook', 'cook/here', 'OK! Here are some peas. Are you thirsty?', 'Tamam! İşte bezelye. Susadın mı?'),
        Me('alya/thirsty', 'Yes, I am. Have you got any orange juice?', 'Evet, susadım. Portakal suyunuz var mı?', 'Evet, susadım de. Portakal suyu var mı diye sor.'),
        P('cook', 'cook/sorry', "Sorry, we haven't got any juice. We've got milk.", 'Üzgünüm, meyve suyumuz yok. Sütümüz var.'),
        Me('alya/please', 'OK. Can I have some milk, please?', 'Tamam. Biraz süt alabilir miyim, lütfen?', 'Tamam de ve kibarca süt iste.'),
        P('cook', 'cook/here', 'Here you are. Enjoy your lunch!', 'Buyur. Afiyet olsun!'),
        Me('alya/milk', "Thank you very much! It's yummy!", 'Çok teşekkür ederim! Çok lezzetli!', 'Çok teşekkür et. Çok lezzetli olduğunu söyle.'),
      ],
    },
  },
  {
    n: 4,
    title: 'My Week',
    tr: 'Benim Haftam',
    pic: 'fam/call',
    shadow: [
      A('Today is Monday.', 'Bugün pazartesi.'),
      A('I go swimming on Mondays.', 'Pazartesileri yüzmeye giderim.'),
      A('I play tennis on Wednesdays.', 'Çarşambaları tenis oynarım.'),
      A('My favourite lesson is English.', 'En sevdiğim ders İngilizce.'),
      A('I ride my bike in the park.', 'Parkta bisiklete binerim.'),
      A("I don't go to school on Sundays.", 'Pazar günleri okula gitmem.'),
      A('What do you do on Saturdays?', 'Cumartesileri ne yaparsın?'),
      A('See you tomorrow!', 'Yarın görüşürüz!'),
    ],
    vanish: [
      V('act/swim', 'I [go] swimming [on] Mondays.', 'Pazartesileri yüzmeye giderim.'),
      V('act/bike', 'I [ride] my bike [in] the park.', 'Parkta bisiklete binerim.'),
      V('act/tv', 'I [watch] TV on [Fridays].', 'Cumaları televizyon izlerim.'),
      V('act/sleep', "I [don't] go to [school] on Sundays.", 'Pazar günleri okula gitmem.'),
      V('act/friends', '[What] do you [do] on Saturdays?', 'Cumartesileri ne yaparsın?'),
    ],
    mine: [
      M('On Mondays I …', 'Pazartesileri ne yaparsın?', ['act/swim', 'act/toys', 'act/tv'], A('On Mondays I go swimming.', 'Pazartesileri yüzmeye giderim.'), A('On Mondays I play with my toys.', 'Pazartesileri oyuncaklarımla oynarım.')),
      M('On Saturdays I …', 'Cumartesileri ne yaparsın?', ['act/friends', 'act/bike', 'act/games'], A('On Saturdays I play with my friends.', 'Cumartesileri arkadaşlarımla oynarım.'), A('On Saturdays I ride my bike.', 'Cumartesileri bisiklete binerim.')),
      M('My favourite lesson is …', 'En sevdiğin ders ne?', ['obj/book', 'obj/board', 'diary/write'], A('My favourite lesson is Maths.', 'En sevdiğim ders matematik.'), A('My favourite lesson is English.', 'En sevdiğim ders İngilizce.')),
      M('My favourite day is … because …', 'En sevdiğin gün hangisi? Neden?', ['fam/grandma', 'act/sleep', 'act/football'], A('My favourite day is Sunday because I visit my grandma.', 'En sevdiğim gün pazar çünkü anneannemi ziyaret ederim.'), A('My favourite day is Saturday because I play football.', 'En sevdiğim gün cumartesi çünkü futbol oynarım.')),
    ],
    scene: {
      bg: 'bg/tiyatro-yatay',
      items: [
        { k: 'act/swim', x: 25, h: 33, b: 50, label: 'Monday' },
        { k: 'act/football', x: 50, h: 35, b: 50, label: 'Wednesday' },
        { k: 'act/tv', x: 75, h: 33, b: 50, label: 'Friday' },
        { k: 'act/friends', x: 36, h: 33, b: 6, label: 'Saturday' },
        { k: 'fam/grandma', x: 64, h: 36, b: 6, label: 'Sunday' },
      ],
      ideas: [T('What do you do on Mondays?', 'Pazartesileri ne yaparsın?'), T('What do you do on Wednesdays?', 'Çarşambaları ne yaparsın?'), T('What do you do on Fridays?', 'Cumaları ne yaparsın?'), T('What do you do on Saturdays?', 'Cumartesileri ne yaparsın?'), T('What do you do on Sundays?', 'Pazarları ne yaparsın?')],
      model: [A('I go swimming on Mondays.', 'Pazartesileri yüzmeye giderim.'), A('I play football on Wednesdays.', 'Çarşambaları futbol oynarım.'), A('I watch TV on Fridays.', 'Cumaları televizyon izlerim.'), A('I play with my friends on Saturdays.', 'Cumartesileri arkadaşlarımla oynarım.'), A('I visit my grandma on Sundays.', 'Pazarları anneannemi ziyaret ederim.')],
    },
    qa: [
      Q(T('What day is it today?', 'Bugün günlerden ne?'), A('Today is Monday. I go swimming on Mondays.', 'Bugün pazartesi. Pazartesileri yüzmeye giderim.'), "I'm happy today.", 'My favourite colour is lilac.'),
      Q(T('What do you do on Saturdays?', 'Cumartesileri ne yaparsın?'), A('I play with my friends. We play football.', 'Arkadaşlarımla oynarım. Futbol oynarız.'), "I'm under the table.", "It's a new kite."),
      Q(T("What's your favourite lesson?", 'En sevdiğin ders ne?'), A('My favourite lesson is English. I like my teacher.', 'En sevdiğim ders İngilizce. Öğretmenimi severim.'), 'My favourite food is chicken.', "No, I haven't got a cat."),
      Q(T('Do you go to school on Sundays?', 'Pazar günleri okula gider misin?'), A("No, I don't. I sleep and play.", 'Hayır, gitmem. Uyurum ve oynarım.'), "Yes, it is. It's Monday.", 'I like milk and bananas.'),
      Q(T('When do you watch TV?', 'Ne zaman televizyon izlersin?'), A('I watch TV on Fridays. I like cartoons.', 'Cumaları televizyon izlerim. Çizgi film severim.'), 'I watch it in my lunchbox.', 'My dad is very funny.'),
    ],
    play: {
      title: 'Leo Is Calling!',
      tr: 'Leo Arıyor!',
      bg: 'bg/gunluk-oda-yatay',
      turns: [
        P('leo', 'leo/wave', "Hi, Alya! It's Leo. What day is it today?", 'Selam Alya! Ben Leo. Bugün günlerden ne?'),
        Me('fam/call', 'Hi, Leo! Today is Friday.', 'Selam Leo! Bugün cuma.', 'Leo’ya selam ver. Bugün cuma de.'),
        P('leo', 'leo/talk', 'What do you do on Saturdays?', 'Cumartesileri ne yaparsın?'),
        Me('fam/call', 'I play tennis on Saturdays. What about you?', 'Cumartesileri tenis oynarım. Ya sen?', 'Cumartesileri tenis oynadığını söyle. Ya sen, diye sor.'),
        P('leo', 'leo/happy', 'I play football. Do you go swimming?', 'Ben futbol oynarım. Yüzmeye gider misin?'),
        Me('fam/call', 'Yes, I do. I go swimming on Mondays.', 'Evet, giderim. Pazartesileri yüzmeye giderim.', 'Evet de. Hangi gün yüzmeye gittiğini söyle.'),
        P('leo', 'leo/think', "What's your favourite day?", 'En sevdiğin gün hangisi?'),
        Me('fam/call', 'My favourite day is Sunday. I visit my grandma.', 'En sevdiğim gün pazar. Anneannemi ziyaret ederim.', 'En sevdiğin gün pazar. O gün kimi ziyaret ediyorsun?'),
        P('leo', 'leo/wave', 'Nice! See you on Monday!', 'Güzel! Pazartesi görüşürüz!'),
        Me('alya/wave', 'See you on Monday, Leo! Bye!', 'Pazartesi görüşürüz Leo! Hoşça kal!', 'Pazartesi görüşürüz de ve vedalaş.'),
      ],
    },
  },
  {
    n: 5,
    title: 'My Room',
    tr: 'Benim Odam',
    pic: 'cat/box',
    shadow: [
      A('This is my room.', 'Bu benim odam.'),
      A('My bag is under the table.', 'Çantam masanın altında.'),
      A('The cat is in the box!', 'Kedi kutunun içinde!'),
      A('Whose ball is this?', 'Bu top kimin?'),
      A("It's mine. It isn't yours.", 'Benim. Senin değil.'),
      A('These are my books.', 'Bunlar benim kitaplarım.'),
      A('My bike is old, but my kite is new.', 'Bisikletim eski ama uçurtmam yeni.'),
      A("I don't know. Let's look!", 'Bilmiyorum. Hadi bakalım!'),
    ],
    vanish: [
      V('obj/bag', 'My bag is [under] the [table].', 'Çantam masanın altında.'),
      V('cat/box', 'The cat is [in] the [box].', 'Kedi kutunun içinde.'),
      V('obj/orange-ball', '[Whose] ball is [this]?', 'Bu top kimin?'),
      V('alya/i', "It's [mine]. It isn't [yours].", 'Benim. Senin değil.'),
      V('obj/kite', 'My bike is [old], but my kite is [new].', 'Bisikletim eski ama uçurtmam yeni.'),
    ],
    mine: [
      M("In my room, I've got …", 'Odanda neler var?', ['obj/clock', 'obj/book', 'obj/kite'], A("In my room, I've got a clock and two books.", 'Odamda bir saat ve iki kitap var.'), A("In my room, I've got a teddy bear and a kite.", 'Odamda bir oyuncak ayı ve bir uçurtma var.')),
      M('My bag is …', 'Çantan nasıl? Rengi ne, nerede?', ['obj/bag', 'obj/backpack', 'newold/box-new'], A("My bag is lilac. It's on the table.", 'Çantam lila. Masanın üstünde.'), A("My bag is new. It's under the table.", 'Çantam yeni. Masanın altında.')),
      M('My … is new, but my … is old.', 'Neyin yeni, neyin eski?', ['newold/bike-new', 'newold/ball-old', 'newold/box-old'], A('My bike is new, but my ball is old.', 'Bisikletim yeni ama topum eski.'), A('My box is new, but my bike is old.', 'Kutum yeni ama bisikletim eski.')),
      M('My favourite toy is …', 'En sevdiğin oyuncak ne?', ['obj/teddy-bear', 'obj/robot', 'obj/kite'], A("My favourite toy is my teddy bear. It's brown.", 'En sevdiğim oyuncak ayıcığım. Kahverengi.'), A("My favourite toy is my robot. It's blue.", 'En sevdiğim oyuncak robotum. Mavi.')),
    ],
    scene: {
      bg: 'bg/oyuncak-odasi-yatay',
      items: [
        { k: 'obj/robot', x: 32, h: 24, b: 52 },
        { k: 'obj/clock', x: 50, h: 18, b: 74 },
        { k: 'obj/teddy-bear', x: 65, h: 24, b: 52 },
        { k: 'cat/sit', x: 50, h: 30, b: 31 },
        { k: 'obj/orange-ball', x: 50, h: 14, b: 4 },
        { k: 'obj/bag', x: 90, h: 26, b: 4 },
      ],
      ideas: [T('Where is the cat?', 'Kedi nerede?'), T('Where is the ball?', 'Top nerede?'), T('What colour is the bag?', 'Çanta ne renk?'), T('What toys can you see?', 'Hangi oyuncakları görüyorsun?'), T('Do you like this room?', 'Bu odayı sever misin?')],
      model: [A('The cat is on the table.', 'Kedi masanın üstünde.'), A('The ball is under the table.', 'Top masanın altında.'), A('The bag is lilac.', 'Çanta lila.'), A('I can see a robot and a teddy bear.', 'Bir robot ve bir oyuncak ayı görüyorum.'), A('I like this room.', 'Bu odayı seviyorum.')],
    },
    qa: [
      Q(T("What's in your room?", 'Odanda ne var?'), A("I've got a bed, a table and a clock.", 'Bir yatağım, bir masam ve bir saatim var.'), "I've got two years old.", "It's Monday today."),
      Q(T('Where is your bag?', 'Çantan nerede?'), A("It's under the table. It's lilac.", 'Masanın altında. Lila renkli.'), 'Yes, I can. I can swim.', "I'm seven years old."),
      Q(T("What's your favourite toy?", 'En sevdiğin oyuncak ne?'), A("My favourite toy is my kite. It's new.", 'En sevdiğim oyuncak uçurtmam. Yeni.'), 'I go to school on Mondays.', 'My mum has got glasses.'),
      Q(T('Is your bike new or old?', 'Bisikletin yeni mi, eski mi?'), A("It's old, but I like it.", 'Eski ama onu seviyorum.'), "Yes, I am. I'm thirsty.", "It's in the park."),
      Q(T("What's your favourite animal?", 'En sevdiğin hayvan ne?'), A('My favourite animal is the cat. Cats are funny.', 'En sevdiğim hayvan kedi. Kediler komik.'), 'My favourite day is Sunday.', 'I like my new shoes.'),
    ],
    play: {
      title: "Where's My Cat?",
      tr: 'Kedim Nerede?',
      bg: 'bg/gunluk-oda-yatay',
      turns: [
        P('mia', 'mia/talk', 'Hi, Alya! Are you OK?', 'Selam Alya! İyi misin?'),
        Me('alya/sad', "No, I'm not. Where's my cat?", 'Hayır, değilim. Kedim nerede?', 'Hayır, iyi değilim de. Kedinin nerede olduğunu sor.'),
        P('mia', 'mia/think', "I don't know. Is it under the table?", 'Bilmiyorum. Masanın altında mı?'),
        Me('alya/think', "No, it isn't. It isn't on the bed.", 'Hayır, değil. Yatağın üstünde de değil.', 'Hayır, değil de. Yatağın üstünde de olmadığını söyle.'),
        P('mia', 'mia/point', 'Whose box is this?', 'Bu kutu kimin?'),
        Me('alya/i', "It's mine. Let's look in the box!", 'Benim. Hadi kutunun içine bakalım!', 'Benim de. Kutunun içine bakalım de.'),
        P('mia', 'mia/happy', 'Look! I can see two ears!', 'Bak! İki kulak görüyorum!'),
        Me('alya/happy', "Here's my cat! It's in the box!", 'İşte kedim! Kutunun içinde!', 'İşte kedim de. Kedinin kutunun içinde olduğunu söyle.'),
        P('mia', 'mia/happy', "It's very funny! What's your favourite animal?", 'Çok komik! En sevdiğin hayvan ne?'),
        Me('alya/jump', 'My favourite animal is the cat!', 'En sevdiğim hayvan kedi!', 'En sevdiğin hayvanın kedi olduğunu söyle.'),
      ],
    },
  },
  {
    n: 6,
    title: 'Help! We’re Lost!',
    tr: 'İmdat! Kaybolduk!',
    pic: 'mia/lost',
    shadow: [
      A('Excuse me. Can you help me, please?', 'Affedersiniz. Bana yardım eder misiniz, lütfen?'),
      A("We're lost!", 'Kaybolduk!'),
      A('Where is the park?', 'Park nerede?'),
      A("I'm tired and thirsty.", 'Yorgunum ve susadım.'),
      A('Are you OK?', 'İyi misin?'),
      A("Don't be scared. Come with me!", 'Korkma. Benimle gel!'),
      A("I've got an idea!", 'Bir fikrim var!'),
      A('Can you say it again, please?', 'Tekrar söyler misiniz, lütfen?'),
    ],
    vanish: [
      V('mia/lost', '[Can] you [help] me, please?', 'Bana yardım eder misin, lütfen?'),
      V('alya/tired', "I'm [tired] and [thirsty].", 'Yorgunum ve susadım.'),
      V('mia/fell', '[Are] you [OK]?', 'İyi misin?'),
      V('story/come', "[Don't] be scared. [Come] with me!", 'Korkma. Benimle gel!'),
      V('story/dontknow', 'Can you [say] it [again], please?', 'Tekrar söyler misin, lütfen?'),
    ],
    mine: [
      M("Today I'm …", 'Bugün nasıl hissediyorsun?', ['alya/happy', 'alya/tired', 'alya/hungry'], A("Today I'm happy, but I'm tired.", 'Bugün mutluyum ama yorgunum.'), A("Today I'm hungry, but I'm happy.", 'Bugün açım ama mutluyum.')),
      M("I'm happy when …", 'Ne zaman mutlu olursun?', ['act/friends', 'fam/grandma', 'food/cake'], A("I'm happy when I play with my friends.", 'Arkadaşlarımla oynarken mutlu olurum.'), A("I'm happy when I visit my grandma.", 'Anneannemi ziyaret edince mutlu olurum.')),
      M("I'm scared of …", 'Neden korkarsın?', ['animal/spider', 'animal/rat', 'animal/lizard'], A("I'm scared of spiders.", 'Örümceklerden korkarım.'), A("I'm scared of rats.", 'Farelerden korkarım.')),
      M('Can you …, please?', 'Birinden yardım iste.', ['mia/lost', 'story/dontknow', 'obj/book'], A('Can you open my bag, please?', 'Çantamı açar mısın, lütfen?'), A('Can you help me, please?', 'Bana yardım eder misin, lütfen?')),
    ],
    scene: {
      bg: 'bg/orman-gol-yatay',
      items: [
        { k: 'mia/fell', x: 30, h: 40, b: 8 },
        { k: 'alya/thirsty', x: 49, h: 56, b: 6 },
        { k: 'leo/happy', x: 67, h: 54, b: 12 },
        { k: 'animal/duck', x: 83, h: 20, b: 14 },
      ],
      ideas: [T('What can you see?', 'Ne görüyorsun?'), T('Is Mia happy?', 'Mia mutlu mu?'), T('How does Alya feel?', 'Alya nasıl hissediyor?'), T('How does Leo feel?', 'Leo nasıl hissediyor?'), T('Where is the duck?', 'Ördek nerede?')],
      model: [A('I can see a lake and trees.', 'Bir göl ve ağaçlar görüyorum.'), A("Mia is sad. She isn't OK.", 'Mia üzgün. İyi değil.'), A('Alya is thirsty.', 'Alya susamış.'), A('Leo is very happy.', 'Leo çok mutlu.'), A('The duck is in the mud.', 'Ördek çamurun içinde.')],
    },
    qa: [
      Q(T('How do you feel today?', 'Bugün nasıl hissediyorsun?'), A("I'm happy, but I'm hungry.", 'Mutluyum ama açım.'), "It's Friday today.", "I've got a lilac bag."),
      Q(T("You're lost. What do you say?", 'Kayboldun. Ne dersin?'), A("Excuse me. I'm lost. Can you help me, please?", 'Affedersiniz. Kayboldum. Bana yardım eder misiniz, lütfen?'), "I'm seven years old. Goodbye!", 'My favourite food is pizza.'),
      Q(T('Your friend falls down. What do you say?', 'Arkadaşın düştü. Ne dersin?'), A('Are you OK? I can help you.', 'İyi misin? Sana yardım edebilirim.'), 'I like cakes. Yummy!', "It's my new bike."),
      Q(T("You don't understand me. What do you say?", 'Beni anlamadın. Ne dersin?'), A("Sorry, I don't understand. Can you say it again, please?", 'Üzgünüm, anlamadım. Tekrar söyler misin, lütfen?'), 'Yes, I can. I can ride a bike.', 'My name is Alya.'),
      Q(T('Are you scared of spiders?', 'Örümceklerden korkar mısın?'), A("Yes, I am. I don't like spiders.", 'Evet, korkarım. Örümcek sevmem.'), "Yes, I have. I've got a book.", "It's on Monday."),
    ],
    play: {
      title: 'Lost in the Forest',
      tr: 'Ormanda Kaybolduk',
      bg: 'bg/orman-gol-yatay',
      turns: [
        P('mia', 'mia/think', "Alya! Where's the park?", 'Alya! Park nerede?'),
        Me('story/dontknow', "I don't know. We're lost!", 'Bilmiyorum. Kaybolduk!', 'Bilmiyorum de. Kaybolduğunuzu söyle.'),
        P('mia', 'mia/lost', "Oh no! I'm scared.", 'Olamaz! Korkuyorum.'),
        Me('story/come', "Don't be scared. Come with me!", 'Korkma. Benimle gel!', 'Korkma de. Seninle gelmesini söyle.'),
        P('mia', 'mia/fell', 'Ouch! My leg!', 'Ah! Bacağım!'),
        Me('alya/scared', 'Are you OK? Can you stand up?', 'İyi misin? Ayağa kalkabilir misin?', 'İyi misin diye sor. Ayağa kalkabilir mi, sor.'),
        P('mia', 'mia/thanks', "Yes, I can. Thank you. I'm thirsty.", 'Evet, kalkabilirim. Teşekkürler. Susadım.'),
        Me('alya/please', "Here you are. I've got some water.", 'Buyur. Biraz suyum var.', 'Buyur de. Biraz suyun olduğunu söyle.'),
        P('mia', 'mia/point', 'Look! I can see the park!', 'Bak! Parkı görüyorum!'),
        Me('story/yippee', "Yippee! We aren't lost now!", 'Yaşasın! Artık kayıp değiliz!', 'Çok sevin. Artık kayıp olmadığınızı söyle.'),
      ],
    },
  },
  {
    n: 7,
    title: 'The Big Show',
    tr: 'Büyük Gala',
    pic: 'momo/wave',
    shadow: [
      A('Hello, everybody! Welcome to my show!', 'Herkese merhaba! Gösterime hoş geldiniz!'),
      A("My name is Alya and I'm seven years old.", 'Adım Alya ve yedi yaşındayım.'),
      A('I love my family and my friends.', 'Ailemi ve arkadaşlarımı seviyorum.'),
      A('My favourite food is pizza, but I like salad too.', 'En sevdiğim yemek pizza ama salata da severim.'),
      A('I go swimming on Mondays and I play tennis on Saturdays.', 'Pazartesileri yüzmeye giderim, cumartesileri tenis oynarım.'),
      A("I've got a cat. It's always in the box!", 'Bir kedim var. Hep kutunun içinde!'),
      A('I can speak English!', 'İngilizce konuşabiliyorum!'),
      A('Thank you very much! Goodbye!', 'Çok teşekkür ederim! Hoşça kalın!'),
    ],
    vanish: [
      V('comp/yay', 'Hello, [everybody]! [Welcome] to my show!', 'Herkese merhaba! Gösterime hoş geldiniz!'),
      V('alya/i', 'My name is Alya [and] I’m [seven] years old.', 'Adım Alya ve yedi yaşındayım.'),
      V('scene/we', 'I [love] my [family] and my friends.', 'Ailemi ve arkadaşlarımı seviyorum.'),
      V('act/swim', 'I go [swimming] [on] Mondays.', 'Pazartesileri yüzmeye giderim.'),
      V('alya/jump', 'I [can] [speak] English!', 'İngilizce konuşabiliyorum!'),
    ],
    mine: [
      M('Hello! My name is … and I …', 'Kendini tanıt.', ['alya/wave', 'alya/i', 'alya/my-glasses'], A('Hello! My name is Alya and I like tennis.', 'Merhaba! Adım Alya ve tenis severim.'), A("Hello! My name is Alya and I've got pink glasses.", 'Merhaba! Adım Alya ve pembe gözlüğüm var.')),
      M('I like … and …, but I don’t like …', 'Neleri sever, neyi sevmezsin?', ['food/pizza', 'act/swim', 'fv/onions'], A('I like pizza and swimming, but I don’t like onions.', 'Pizza ve yüzmeyi severim ama soğan sevmem.'), A("I like cats and cakes, but I don't like spiders.", 'Kedileri ve pastayı severim ama örümcek sevmem.')),
      M('On Sundays I … with my …', 'Pazar günleri kiminle ne yaparsın?', ['fam/grandma', 'family/dad', 'act/bike'], A('On Sundays I eat cake with my grandma.', 'Pazar günleri anneannemle pasta yerim.'), A('On Sundays I ride my bike with my dad.', 'Pazar günleri babamla bisiklete binerim.')),
      M('I can …', 'Neler yapabilirsin?', ['act/swim', 'act/football', 'act/bike'], A('I can swim and I can ride a bike.', 'Yüzebilirim ve bisiklete binebilirim.'), A('I can play football and I can speak English.', 'Futbol oynayabilirim ve İngilizce konuşabilirim.')),
    ],
    scene: PARK,
    qa: [
      Q(T('Tell me about you!', 'Bana kendini anlat!'), A("My name is Alya. I'm seven. I like tennis and cats.", 'Adım Alya. Yedi yaşındayım. Tenis ve kedi severim.'), "I'm under the bed. It's very old. I can see two boxes.", "It's a red apple. It's on the table. I like it."),
      Q(T('Tell me about your family!', 'Bana aileni anlat!'), A('I love my family. My dad is funny. I visit my grandma on Sundays.', 'Ailemi seviyorum. Babam komik. Pazarları anneannemi ziyaret ederim.'), "It's a new bike. It's blue. I ride it in the park.", "I like carrots. I don't like onions. Can I have some peas?"),
      Q(T('Tell me about your week!', 'Bana haftanı anlat!'), A('I go to school. I go swimming on Mondays. My favourite day is Saturday.', 'Okula giderim. Pazartesileri yüzmeye giderim. En sevdiğim gün cumartesi.'), 'My favourite colour is lilac. My bag is lilac. I like it.', "No, it isn't my box. It's his box. It's very old."),
      Q(T('Tell me about your favourite food!', 'Bana en sevdiğin yemeği anlat!'), A("My favourite food is pizza. It's yummy. I eat pizza with my friends.", 'En sevdiğim yemek pizza. Çok lezzetli. Arkadaşlarımla pizza yerim.'), "My grandpa has got glasses. He's very funny. I love him.", "Yes, I am. I'm very tired. I'm thirsty too."),
      Q(T('Tell me about your room!', 'Bana odanı anlat!'), A("I've got a bed and a table. My bag is on the table. I like my room.", 'Bir yatağım ve bir masam var. Çantam masanın üstünde. Odamı severim.'), 'I play tennis on Saturdays. I go swimming on Mondays.', "My mum is in the kitchen. She likes pears. She's happy."),
    ],
    play: {
      title: 'Alya and Momo',
      tr: 'Alya ve Momo',
      bg: 'bg/sirk-yatay',
      turns: [
        P('momo', 'momo/wave', "Hello! I'm Momo. I'm a monster! Who are you?", 'Merhaba! Ben Momo. Ben bir canavarım! Sen kimsin?'),
        Me('alya/wave', "Hello, Momo! My name is Alya. I'm seven.", 'Merhaba Momo! Adım Alya. Yedi yaşındayım.', 'Momo’ya selam ver. Adını ve yaşını söyle.'),
        P('momo', 'momo/wave', 'Are you scared?', 'Korktun mu?'),
        Me('alya/happy', "No, I'm not. You're funny!", 'Hayır, korkmadım. Sen komiksin!', 'Hayır de. Momo’ya komik olduğunu söyle.'),
        P('momo', 'momo/wave', "I'm hungry! Have you got any food?", 'Acıktım! Hiç yiyeceğin var mı?'),
        Me('alya/got', "Yes, I have. I've got a sandwich and an apple.", 'Evet, var. Bir sandviçim ve bir elmam var.', 'Evet, var de. Sandviçin ve elman olduğunu söyle.'),
        P('momo', 'momo/sandwich', "Yummy! What's your favourite food?", 'Nefis! En sevdiğin yemek ne?'),
        Me('alya/talk', 'My favourite food is pizza. Do you like pizza?', 'En sevdiğim yemek pizza. Pizza sever misin?', 'En sevdiğin yemeği söyle. Momo pizza sever mi, sor.'),
        P('momo', 'momo/wave', 'Yes, I do! What do you do on Saturdays?', 'Evet, severim! Cumartesileri ne yaparsın?'),
        Me('alya/please', 'I play with my friends. Come with me!', 'Arkadaşlarımla oynarım. Benimle gel!', 'Arkadaşlarınla oynadığını söyle. Onu da çağır.'),
        P('momo', 'momo/wave', "Great! You're my best friend!", 'Harika! Sen benim en iyi arkadaşımsın!'),
        Me('comp/yay', 'Thank you, Momo! Goodbye, everybody!', 'Teşekkürler Momo! Herkese hoşça kalın!', 'Momo’ya teşekkür et. Seyircilere veda et.'),
      ],
    },
  },
]

export const STEPS: { title: string; tr: string }[] = [
  { title: 'Ses odası', tr: reg('tr', 'Ses odasındasın. Önce dinle. Sonra benimle aynı anda söyle. En sonda tek başına söyle ve kendini dinle.') },
  { title: 'Kaybolan replikler', tr: reg('tr', 'Cümledeki kelimeler yavaş yavaş kaybolacak. Üçüncü turda sadece resim kalacak. Cümlenin hepsini sen söyle!') },
  { title: 'Benim cümlem', tr: reg('tr', 'Bu cümleler seni anlatıyor. Cümleyi kendi bilgilerinle tamamla. İki farklı cümle kur!') },
  { title: 'Resmi anlat', tr: reg('tr', 'Resme bak ve soruları dinle. Sorulara İngilizce cevap ver. Cevaplarını annenin telefonundan öğretmenine WhatsApp’ta sesli mesaj olarak gönder!') },
  { title: 'Sahnede sorular', tr: reg('tr', 'Soruyu sadece dinle. Sonra üç cevaptan doğru olanı seç ve o cümleyi yüksek sesle söyle!') },
  { title: 'Tiyatro oyunu', tr: reg('tr', 'Oyun zamanı! Önce metne bakarak prova yap. Sonra metin olmadan oyna. En sonunda perde açılacak!') },
]
/** what to say instead of "em, um" */
export const RESCUE: Line[] = [A('Let me think…', 'Bir düşüneyim…'), A("I don't know the word.", 'Kelimeyi bilmiyorum.'), A('Can you say it again, please?', 'Tekrar söyler misin, lütfen?'), A('How do you say this in English?', 'Buna İngilizcede ne denir?')]
export const UI = {
  hello: reg('tr', 'Tiyatroya hoş geldin Alya! Yedi gün prova yapacağız. Yedinci gün büyük gala var!'),
  curtain: reg('tr', 'Perde açılıyor! Şimdi arkana yaslan ve kendi oyununu dinle.'),
  done: reg('tr', 'Bravo Alya! Bugünkü provan bitti. Harika konuştun!'),
  noSound: reg('tr', 'Seni duyamadım. Biraz daha yüksek sesle söyler misin?'),
}
