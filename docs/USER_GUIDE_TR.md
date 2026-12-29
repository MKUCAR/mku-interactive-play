# MKU Interactive Play v2.27 – Kullanım Kılavuzu

MKU Interactive Play, projeksiyonla zemine veya duvara yansıtılan, kamerayla hareket algılayan 135 oyun ve 12 gece atmosferinden oluşan Türkçe bir Windows uygulamasıdır. İnternet gerekmez. Kamera görüntüsü yalnızca bilgisayarın belleğinde işlenir. Görüntü kaydedilmez, hiçbir yere gönderilmez ve yüz tanıma yapılmaz.

## 1. Gerekenler
- Windows 10/11, 64 bit. Önerilen: 8 GB RAM ve ayrı ekran kartı. Ekran kartı yoksa uygulama işlemciyle de çalışır; bu durumda canlı su ve lav yarı çözünürlükte çizilir.
- Projeksiyon cihazı (HDMI), USB kamera ve hoparlör. Logitech C170 ile çalışır, ancak görüş açısı dar (58°) olduğu için yetişkinler kadraja sığmayabilir. Yeni kamera alınacaksa en az 90° görüş açılı, karanlıkta iyi görüntü veren bir model önerilir (1080p yeterli).
- Zeminde en az 2,5 × 1,5 m boş, kaymayan bir alan.

## 2. Kurulum
1. `MKU_Interactive_Play_2.27.2.zip` dosyasını bir klasöre açın ve içindeki `setup.cmd` dosyasını çift tıklayın.
2. Windows “bilinmeyen yayımcı” (SmartScreen) uyarısı gösterebilir, çünkü dosya dijital olarak imzalı değildir. **Ek bilgi → Yine de çalıştır** seçeneğiyle devam edebilirsiniz. Dosyayı yalnızca güvendiğiniz kaynaktan aldıysanız bunu yapın.
3. Kurulum yönetici izni istemez. Uygulama `%LOCALAPPDATA%\Programs\MKU Interactive Play` klasörüne kurulur. Masaüstüne ve Başlat menüsüne kısayol eklenir.
4. **Kaldırma:** Ayarlar → Uygulamalar → *MKU Interactive Play* → Kaldır. Ayarlar ve kalibrasyon kayıtlarını saklamayı ya da silmeyi seçebilirsiniz.
5. **Taşınabilir kullanım:** Paketteki `MKUInteractivePlay.zip` dosyasını bir klasöre açın ve `MKUInteractivePlay.exe` dosyasını çalıştırın.
6. Dosyaların bozulmadığını `SHA256SUMS.txt` ile kontrol edebilirsiniz.

Ayarlar `%LOCALAPPDATA%\MKUTeknoloji\InteractivePlay` klasöründe tutulur. Kurulum mevcut ayarları korur ve önce bir yedek alır.

## 3. Donanımı yerleştirme
- **Projektör:** HDMI ile bağlayın. Windows'ta **Win + P → Genişlet** seçin. Uygulama projektörü kendisi bulur ve oyunları orada tam ekran açar. Kontrol paneli dizüstü ekranında kalır.
- **Kamera:** Projeksiyon alanının tamamını ve oyuncunun bütün vücudunu görecek biçimde, mümkünse yüksekte yerleştirin. **Kamerayı bantla sabitleyin:** kalibrasyondan sonra kamera ya da projektör biraz oynarsa ayak noktaları 30–40 cm kayabilir. Kablo oyun alanından geçmesin.
- **Yön (180° çevirme):** Zemin oyunları varsayılan olarak 180° çevrilmiş açılır. Yazılar ve soru kartı projektör tarafında kalır; çocuk projektöre dönük oynar, gölgesi arkasına düşer ve yazının üstünü kapatmaz. Ayar **Kamera ve Kalibrasyon** sekmesinde “Zemin oyunlarını 180° çevir” kutusundadır. Tek bir oyun için **Oyunlar** sekmesinde oyunu seçip **↻ 180°** düğmesini kullanın.
- **Işık:** Oyun sırasında **oda ışığı açık olsun** (ör. sarı lamba). Tamamen karanlık odada kamera kişiyi neredeyse hiç göremiyor (denemede karelerin %0–4'ü). Güneş ışığı ya da hareketli gölgeler algılamayı bozar.

> **Yalnız Logitech C170 kullananlar için:** Geliştirme bilgisayarında bu kamera takılıyken Windows ses servisinin kilitlendiği görüldü. Bu durumda uygulama ve kamera açılmaz. Çözüm, C170'in yalnız mikrofonunu kapatmaktır. Yönetici PowerShell'de `Araclar\c170_mikrofon_kapat.ps1` dosyasını çalıştırın. Geri almak için `c170_mikrofon_ac.ps1` dosyasını kullanın. Ayrıntılar Sorun Giderme bölümünde.

## 4. Kontrol paneli
Panel beş sekmeden oluşur. Alttaki çubukta her zaman şu düğmeler bulunur: **▶ Başlat · ⏸ Duraklat · ⏵ Devam · ↻ Yeniden · ❓ Nasıl oynanır · ■ Bitir · ⬛ Siyah · 🔊 Ses**. Üst şeritte projektör, kamera, giriş modu, görülen kişi sayısı ve kare hızı gösterilir.

| Sekme | Ne yapılır |
|---|---|
| 🎮 Oyunlar | Oyunu ve profili (Minik / Çocuk / Yetişkin) seçin, puanı ve etabı izleyin. |
| 📷 Kamera ve Kalibrasyon | Kamerayı açın, canlı önizlemeye bakın, giriş modunu seçin, kalibrasyon yapın. |
| 🖥️ Projeksiyon | Oyunların gösterileceği ekranı seçin, tam ekranı açıp kapatın, siyah ekran ve test deseni kullanın. |
| 🌙 Gece Modu | 12 atmosferden birini seçin; parlaklık, hareket, ses, uyku zamanlayıcısı ve çerçeveyi ayarlayın, kendi resminizi ya da videonuzu gösterin. |
| ⚙️ Ayarlar ve Yardım | Ses düzeyi, sesli yönerge testi, poz modeli (Hızlı / Dengeli / Hassas) ve güvenlik notları. |

**Kısayollar (projeksiyon penceresi):** Boşluk başlatır, Esc duraklatır, B siyah ekranı açıp kapatır, M sesi kısar, ok tuşları ve WASD hareket ettirir. Ctrl+B her iki pencerede de siyah ekranı açar. Panelde F11 projeksiyonun tam ekranını açıp kapatır.

## 5. İlk ayar (yaklaşık 5 dakika)
1. **Projeksiyon** sekmesinde projektörü (ör. *EPSON PJ*) seçin.
2. **Kamera** sekmesinde kamerayı seçin ve **📷 Kamerayı aç** düğmesine basın. Önizlemede projeksiyon alanının tamamı görünmeli. USB kamera kullanıyorsanız listedeki sanal telefon kameralarını seçmeyin.
3. **✨ Otomatik kalibrasyon:** Alanda kimse durmasın ve oda ışığı sabit kalsın. Projektör sırayla 12 beyaz nokta gösterir, ardından 11 doğrulama noktası gelir. Sonuçta hata yüzdesi görünür. **GEÇTİ** yazıyorsa kalibrasyon hazırdır.
   - Otomatik kalibrasyon başarısız olursa **✋ Elle 4 köşe** düğmesine basın. Projektördeki sarı hedefin önizlemedeki yerine sırayla tıklayın. Ardından **🎯 Elle doğrulama** ile 11 noktayı kontrol edin.
   - İsterseniz projeksiyonun genişliğini ve yüksekliğini metreyle ölçüp cm olarak girin. Böylece hata cm olarak da raporlanır.
4. **Giriş modu** olarak *Kamera ile oyna* seçin.
5. Neon Run ve dans için oyuncu kameraya dönük, düz dururken **🧍 Nötr duruşu kaydet** düğmesine basın. Bu işlem birkaç saniye hareketsiz durulunca kendiliğinden de yapılır.

6. **⭐ Ayak hizalama:** Oyuncu (çocuk da olabilir) projeksiyondaki sarı yıldızlara sırayla basar ve her birinde 3–4 saniye kıpırdamadan durur (5 yıldız, yaklaşık 1 dakika). Program, ayak noktasının yıldızdan ne kadar kaydığını ölçer ve alanın her yerinde düzeltir. Sonuçta "ortalama sapma X pikselden Y piksele indi" mesajı çıkar. Kalibrasyondan sonra ya da oyuncu değişince (ör. küçük çocuk yerine büyüğü) tekrarlayın.
7. **Ayak algılama** seçeneği: *Otomatik* (önerilen), *İskelet* (vücut görünüyorsa) ya da *Zemin* (kamera yalnız ayakları görüyorsa; projeksiyondaki gölge değişiminden basmayı bulur, henüz deneme aşamasında).

Kalibrasyon kamera ve ekran çifti için saklanır. Kamera, projektör ya da çözünürlük değişirse yeniden kalibrasyon istenir. Önizlemedeki mavi çerçeve projeksiyonla üst üste gelmiyorsa kamera ya da projektör oynamıştır: otomatik kalibrasyonu yenileyin.

## 6. Oyunlar
Her oyunun üç profili vardır. **Minik** (2–4 yaş) profilinde süre, can ve kaybetme baskısı yoktur; bu profil yetişkin gözetiminde oynanır. **Çocuk** profili 5–9 yaş içindir ve etaplı, toleranslı bir oyun sunar. **Yetişkin** profili hızlı ve zordur. Her oyun kısa bir sesli anlatım, 3–2–1 geri sayımı ve 3 etapla ilerler, sonunda yıldızlarla biter.

| Oyun | Nasıl oynanır |
|---|---|
| **Neon Run** (3B) | Koşucu robotu sağa/sola adımla şerit değiştirerek, zıplayarak ve eğilerek yönetin. Bariyerin üstünden zıplayın, kemerin altından eğilin, bloğun yanından geçin. Jeton toplayın. Temalar: Neon Tünel, Gece Ormanı, Uzay Yolu. |
| **Balon Adası** | Balonlara basın. Patlayan balon her seferinde **farklı ve güvenli bir yerde** yeniden doğar: ayağınızın altında ya da önceki yerinde değil. Altın balon 3 kat puan verir. |
| **Gol Ustası** | Topa ayağınızla vurun. Vuruş yönü ayağınızdan topa doğrudur. Kaleci, 3. etapta da savunma mankeni vardır. |
| **Galaksi Kurtarma** | Uzayda süzülen kapsüllere basıp astronotları kurtarın. Kristal kapsül 3 kat puan verir. |
| **Melodi Bahçesi** | Nilüfer notalarına basarak çalın. Parlayan notayı izleyerek şarkıyı tamamlayın. Yetişkinde *dinle–tekrarla* etabı vardır. |
| **Renk Dedektifi** | Baykuş dedektifin istediği rengi, 2. ve 3. etapta da şekli bulun. |
| **Bilgi Adası** | Harfler (I/İ, O/Ö, U/Ü), sayma (0–10) ve resmin ilk harfi. |
| **Orman Macerası** | Her turda hayvanın sesi çalar ve adı seslendirilir: “Miyav miyav! Kedi nerede? Kediyi bul!”. Üstteki kartta hayvanın resmi görünür; ses 7 saniyede bir tekrarlanır. Yanlış hayvana basınca o hayvanın sesi ve adı duyulur (“Bu köpek! Hav hav!”). **Minik**te aranan hayvan durur, zıplar ve parlar; yanlışta ceza yoktur. Çocuk/Yetişkin 3. etapta hayvan yalnız sesinden tanınır, üç denemeden sonra adı söylenir. |
| **Koi Göleti** | Gerçek dalgalı bir gölet. İstenen renkteki balığın (kırmızı, sarı, beyaz, siyah, turuncu, benekli) yanına basın: su halka halka dalgalanır, yem düşer, balık yemi yer. Minik'te balık çocuğun ayağına doğru yüzer. Yetişkinde balığın tam üstüne basarsanız balık ürker. |
| **Seksek** *(yeni, zıplama)* | Asfalt üstünde tebeşirle çizilmiş seksek. Taş bir kareye düşer; taşlı kareye basmadan 1'den GÖK'e sırayla sek sek zıplayın, her kare yüksek sesle sayılır. Taşlı kareye basmak bir can götürür. Minik'te taş yoktur; parlayan kareye basıp 1'den 6'ya sayılır. |
| **Dere Geçidi** *(yeni, zıplama)* | Akan derede yosunlu taşlara basarak karşı kıyıdaki iskeleye geçin, sonra geri dönün. Suya basınca su sıçrar ve halkalar akıntıyla gider. Çocuk en az 1, yetişkin en az 2 taşa basmadan geçiş sayılmaz. Altın yıldızlı taş bonus verir; kurbağalı taş sürpriz yapar. |
| **Lav Zemini** *(yeni, zıplama)* | “Yer lav!” oyunu. Kayalardaki kristalleri toplayın. Lav kabarınca “üç, iki, bir” sayılır: o anda ayağı lavda olan bir can kaybeder. Kabarmadan sonra bazı kayalar batar, yenileri yükselir. Minik'te kabarma yoktur. |
| **Kar Altında Kim Var?** | Zemini kar kaplar. Karın üstünde yürüyün: ayağın altındaki kar erir, resim açılır. Resim yeterince açılınca saklanan hayvan zıplar, sesi ve adı söylenir (“Hav hav! Kar altında köpek varmış!”), sonra yeniden kar yağar. Çocuk 3. etapta ve Yetişkin her zaman yağan karla yarışır. |
| **Civciv Yumurtaları** | Saman yuvalardaki yumurtalara basın: çatlar, civciv çıkar ve annesinin peşine katılır. Minik'te tek basış yeter ve her civciv sayılır. Çocuk'ta iki basış gerekir; 2. etaptan sonra anne tavuk bir renk ister (beyaz, kahverengi, mavi, benekli). Yetişkin'de üç basış ve süre vardır. |
| **Kumda Hazine** | Sahil kumunda parıldayan yerlere basıp kazın: sandık, inci, deniz yıldızı, deniz kabuğu çıkar. Minik'te yerler çarpıyla işaretlidir ve tek basış yeter. Kumda dolaşan yengeç ayak yaklaşınca kaçar. |
| **Hafıza Davulları** | Davullar ışık ve sesle bir ezgi çalar; sıra gelince aynı davullara aynı sırayla basılır. Her doğru ezgide ezgi bir vuruş uzar. Minik'te yalnız yanan davula basılır. Yetişkin'de 6 davul ve 3 can vardır. |
| **Pizza Atölyesi** | Sipariş fişine göre pizza yapılır: önce sos, sonra peynir, sonra istenen sayıda malzeme. Kâseye basınca malzeme pizzaya uçar; pizza fırında pişer. Minik'te sıra yoktur, 8 malzemede pizza fırına girer. |
| **Ne Önce Olur?** *(yeni)* | Karışık resim kartlarını (tohum → çiçek, yumurta → civciv, balon, elma, mum, kardan adam) olay sırasıyla seçin; kartlar 1-2-3 kutularına uçar. Minik 2, Çocuk 3, Yetişkin 4 kart. |
| **Patpat Naylon** *(yeni deneyim)* | Zemin kocaman bir balonlu naylon: basılan kabarcıklar "pat" diye patlar ve altındaki gizli resim (gökkuşağı, deniz, yıldızlı gece) ortaya çıkar. |
| **Hece Davulu** | Resimli kelime (KE-Dİ, EL-MA, PA-TA-TES) hece hece söylenir; hece sayısı kadar noktası olan davula basın, davul her hecede çalar. Yetişkin'de iki kelimeden hecesi çok olan seçilir. |
| **Kaya Tırmanışı** | Bir sağda bir solda parlayan tutamaklara basarak ayıcığı zirvedeki bayrağa tırmandırın. Yetişkin'de tutamak 4 saniyede ufalanır, geç kalınca bir adım geri kayılır. |
| **Fener Şenliği** *(deneyim)* | Gece göl kıyısında fenerlere basınca fenerler yanar, gökyüzüne yükselir ve ışık iplikleriyle birbirine bağlanır; yansımaları gölde titrer. |
| **Sayı Doğrusu** | Gölde 0–10 sıralı nilüferler: kurbağanın varacağı nilüfere basın, kurbağa zıplayıp sayarak gider. Minik sayı tanır; Çocuk ileri sayarak toplar; Yetişkin toplama ve çıkarma yapar. |
| **Pinyata** | Sallanan pinyataya vurun; çatlayıp patlayınca saçılan şekerleri toplayın. Yetişkin'de şekerler renk sırasıyla toplanır. |
| **Kağıt Gemiler** *(deneyim)* | Suya basınca dalgalar yayılır ve akıntıdaki kağıt gemileri iter. Gemileri limana yanaştırın; içlerinden minik hayvanlar el sallar. |
| **Kaleci** | Kaleci sizsiniz: sahadan gelen topların varacağı yer sarı izle gösterilir; o noktaya kayarak (sağa sola adım atarak) eldivenlerle kurtarın. Yetişkin'de falsolu ve çift şutlar. |
| **Işık Yolu** | Aynalara basınca ayna döner ve ışın başka yöne seker. Aynaları çevirerek fenerin ışığını kristale ulaştırın. Yetişkin'de şaşırtmaca aynalar. |
| **Su Kanalları** *(deneyim)* | Kumda yürüdükçe kanal kazılır; pınarın suyu kanallardan akar. Su kurumuş çiçeklere ulaşınca çiçek açar, kelebek gelir. |
| **İlk Ses** | Tahtadaki harfle (K, T, A, B, Ö, E, P, L, H, S, M) başlayan resme basın; kelime yazılır, ilk harfi parlar. Minik'te harf yerine kelime söylenir ("Kedi hangisi?"). |
| **Kaç Küp Uzun?** | Yılan, kalem, tren ya da kurdelenin altındaki küpleri sayıp doğru sayıya basın. Minik'te hangisi daha uzun; Yetişkin'de yalnız cetvel çentikleri ve "hangisi daha kısa" soruları. |
| **Mozaik** *(deneyim)* | Beyaz altıgen karolara basınca karolar dönerek renklenir; gizli resim (güneşli deniz, çiçek, balık, gökkuşağı) ortaya çıkar. |
| **Geri Dönüşüm** | Banttan gelen çöpü doğru renkli kutuya atın: mavi kağıt, sarı plastik, yeşil cam, kahverengi organik. Minik'te 2 kutu ve renk ipucu, Yetişkin'de 4 kutu ve hızlanan bant. |
| **Ayı Diyor Ki** | Yalnızca ayı "Ayı diyor ki" derse söylenen renge basın; yaramaz kedi söylerse beklenir. Yetişkin'de iki adımlı komutlar da var. |
| **El Feneri** *(deneyim)* | Karanlık ormanda her ayağın çevresi aydınlanır. Işık bir hayvanın üstünde kalınca ya da üstüne basınca saklanan hayvan ortaya çıkar. |
| **Otobüs Durağı** | Durak tabelasındaki sayı kadar hayvan yolcuyu tek tek otobüse bindirin. Minik'te tabelada noktalar da var; Yetişkin'de toplama ("toplam 7 olsun") ve çıkarma ("3 yolcu insin"). |
| **Balon Yolculuğu** | Balon, zeminde durduğunuz yerin hizasına süzülür; sağa sola yürüyerek yıldızları toplayın. Çocuk ve Yetişkin'de kuşlardan kaçın (puan kaybı yok). |
| **Rüzgârlı Çayır** *(deneyim)* | Uzun çimenler yürüyenin ayağından eğilir. Karahindibalara basınca tohumlar rüzgârla uçar ve düştükleri yerde yeni karahindiba açar. |
| **Parça Resim** | Kesik çizgili resim kalıbına tepsideki uygun şekilleri oturtun (ev, ağaç, roket, araba, kardan adam, tekne). Çocuk'ta resimde olmayan şekiller, Yetişkin'de yanlış boyda parçalar karışır. |
| **Koşu Yarışı** | Yanan basamağa her basışta koşucu bir adım atar. Minik kurbağayla, Çocuk tavşanla yarışır; Yetişkin'de sol ve sağ yarıda iki oyuncu yarışır. |
| **Rüzgâr Çanları** *(deneyim)* | Çanların altında yürüyünce her çan kendi notasını çalar. Altın zile basınca rüzgâr eser, çanlar bir ezgi çalar ve kuşlar havalanır. |
| **Noktaları Birleştir** | Numaralı noktalara sırayla basın; son nokta birleşince gizli resim (yıldız, balık, ev, kalp, roket, tekne) renklenir. Yetişkin'de ikişer sayma ve geriye sayma. |
| **Basket Atışı** | Güç çubuğu yeşil bölgedeyken ATIŞ düğmesine basın, top potaya uçar. Yetişkin'de pota hareket eder ve yeşil bölge daralır. |
| **Çorba Kazanı** | Aşçı ayının tarif kartındaki sebzeleri sırayla kazana atın, sonra kaşıkla karıştırın. Yetişkin'de tarif ilk sebzeden sonra kapanır. |
| **Kaleydoskop** *(deneyim)* | Yürünen her çizgi ortadaki noktanın çevresinde altı kez aynalanır. Parlayan mücevhere basınca ortadaki mandala bir halka büyür. |
| **Ne Eksik?** | Sahnedeki hayvanlara iyice bakın; perde kapanıp açılınca bir hayvan kaybolur. Aşağıdan kaybolan hayvanı seçin. Yetişkin'de kalanların yeri de karışır. |
| **Zar Yolu** | Büyük zara basın, çıkan nokta kadar kareye tek tek basarak tavşanı ilerletin. Merdivenler ileri taşır. Yetişkin profilinde iki oyuncu sırayla oynar. |
| **Sulu Boya** *(deneyim)* | Basılan yere boya damlar ve kâğıtta yayılır, yürüyünce fırça izi kalır. Silik çizilmiş gizli şekillerin üstüne boya damlatınca şekiller renklenir. |
| **Uzay Girdabı** *(deneyim)* | Ayağın olduğu yer yıldız tozunu çeker ve girdap yapar. Basılan yerde yeni gezegen doğar, güneşin etrafında dönmeye başlar. |
| **Kule Yap** | Vinç bloğu sağa sola taşır; blok kulenin üstüne gelince kırmızı BIRAK düğmesine basın. Taşan kısım düşer, kule bulutlara kadar yükselir. |
| **Yol Yap** | Yol karelerine basarak döndürün; araba ile ev arasındaki yol birleşince araba eve gider. |
| **Terazi** | Sol kefedeki meyveleri sayın ve aynı sayıdaki ağırlığı sağ kefeye koyun. Yetişkin'de iki ağırlıkla toplam tutturulur. |
| **Yağmurlu Gün** *(deneyim)* | Durduğunuz yerde şemsiye açılır, altına yağmur yağmaz. Basınca tohum ekilir; yağmur sulayınca mantar ve çiçek büyür, sonunda gökkuşağı çıkar. |
| **Kuzey Işıkları** *(deneyim)* | Yürüdüğünüz yolu renkli ışık perdeleri izler, kar taneleri etrafınızda döner. Işık kristallerine basınca kutup hayvanları selam verir. |
| **Sabun Köpükleri** *(deneyim)* | Gökkuşağı renkli köpüklere basın ya da içinden yürüyün; büyük köpükler küçüklere bölünür. İçinde oyuncak olan köpükleri patlatıp rafı doldurun. |
| **Derin Deniz** *(deneyim)* | Karanlık denizde yürüyünce ışıldayan iz kalır, basınca kabarcıklar yükselir; denizanaları ve fener balığı sizi izler. İstiridyelere basıp incileri toplayın. |
| **Kurabiye Kalıbı** | Sipariş kartındaki şekli ve sayıyı okuyup doğru kalıba basın; kalıp hamuru keser, sipariş bitince tepsi fırına girer. |
| **Saat Kaç?** | Baykuş bir saat söyler; o saati gösteren saate basın. Minik'te tam saatler, Çocuk'ta buçuklar, Yetişkin'de çeyrekler de vardır. |
| **Sihirli Ayna** | Soldaki resmin aynadaki yansımasında eksik kareler var; sağ taraftaki eksik karelere basarak yansımayı tamamlayın. |
| **Kum Bahçesi** *(deneyim)* | Yürüdükçe kumda tırmık çizgileri oluşur, basınca taş konur ve etrafında halkalar çıkar. Parlayan yere taş koyunca bir fener yanar. |
| **Top Havuzu** *(deneyim)* | Basılan ve yürünen yerden renkli toplar sekip kaçar. Parlayan sürpriz topa basınca bütün toplar zıplar. |
| **Çoban** | Kuzuların arkasına basarak onları sarı kapıdan ağıla kovalayın. Kuzular bastığınız yerden uzağa kaçar. |
| **Elma Hasadı** | Ağacın gövdesine basıp elmaları düşürün, istenen sayıda elmayı sepete toplayın. Çürük elmayı almayın; Yetişkin'de kırmızı ve yeşil elmayı ayrı sepete koyun. |
| **Kumsal** *(deneyim)* | Islak kumda yürüyünce ayak izi kalır, dalgalar siler. Kuma basınca bazen kabuk çıkar; parlayan kabukları kovaya toplayın, yengeçler kaçışır. |
| **Domino Yolu** | Son taşın sağındaki noktaları sayın, sol yarısı aynı olan taşı seçin. Yol bitince İT düğmesiyle bütün taşlar sırayla devrilir. |
| **Disko Zemini** *(deneyim)* | Bastığınız karo yanar ve renk dalgası yayılır. Yıldızlı karoya basınca bütün pist ışık gösterisi yapar. |
| **Meyve Suyu** | Siparişte yazan meyveleri tezgâhtan seçip blendıra atın, sonra yeşil ÇALIŞTIR düğmesine basın. Bardaklar dolunca dükkân kapanır. |
| **Şarkıcı Kuşlar** | Telde oturan kuşlardan hangisi şarkı söylerse ona basın; Yetişkin'de kuşların söylediği sırayı tekrarlayın. |
| **Gemi Kaptanı** | Alttaki üç şamandıradan birine basarak gemiyi o şeride geçirin; yıldızları toplayın, kayalardan kaçının. |
| **Sihirli Göl** *(deneyim)* | Kazanma/kaybetme yok. Basılan ve yürünen yerde su halkalanır, balıklar kaçar; durunca balıklar yanınıza gelir. Parlayan nilüfere basınca çiçek açar. |
| **Yıldız Tozu** *(deneyim)* | Zemin gece gökyüzü olur. Yürüyünce yıldız tozu izi kalır, basınca yıldız doğar ve yakın yıldızlar birleşip takımyıldız olur. Altın yıldız dilek fişeği patlatır. |
| **Çiçek Halısı** *(deneyim)* | Çıplak toprağa basıp yürüdükçe çimen biter, çiçek açar. Bahçe doldukça kelebekler, arılar ve uğur böcekleri gelir. |
| **Aç Tırtıl** | Yaprakların üstündeki sayıları sırayla seçin (1, 2, 3...): tırtıl sürünüp yaprağı yer ve uzar. Yapraklar bitince kozaya girip kelebek olur. Yetişkin'de bazen geriye sayılır. |
| **Bovling** | Top pistin başında sağa sola gider; ortaya geldiğinde ATIŞ düğmesine basın, labutlar devrilsin. Minik 3, Çocuk 6, Yetişkin 10 labut. |
| **Uçurtma Şenliği** | Sorulan renkteki (Yetişkin'de renk ve şekildeki) uçurtmaya basın, gökyüzüne yükselip yıldız olsun. |
| **Postacı** | Mektubun üstündeki renge (Minik), numaraya (Çocuk) ya da renk ve numaraya (Yetişkin) bakıp doğru evin posta kutusuna basın; ev sahibi pencereden el sallar. |
| **Kaplumbağa Yarışı** | Ekranın farklı yerlerinde beliren yeşil yapraklara basın, kaplumbağa her yaprakta ileri atılsın ve tavşanı geçsin. Yetişkin'de çürük yapraklara basılmaz. |
| **Saklambaç** | Hayvanlar önce görünür, sonra çalıların arkasına saklanır. Sorulan hayvanın çalısına basın. Minik'te saklananın kulağı biraz görünür. |
| **Renk Karıştırma** | Tuvaldeki resim için istenen rengi yapın: iki boya kovasına basın (kırmızı + sarı = turuncu, mavi + sarı = yeşil, kırmızı + mavi = mor). Minik'te karıştırma yok, söylenen renkteki kovaya basılır; Yetişkin'de beyaz da vardır. |
| **Köprü Kur** | Köprüdeki boşluklara uyan tahtaya basın (kısa, orta, uzun); hepsi dolunca araba dereden geçer. |
| **Kumdan Kale** | Kovalarla büyükten küçüğe kule dikin: kalan en büyük kovaya basın. Kule bitince bayrak dikilir. Yetişkin'de iki kule ve dört kat. |
| **Robot Yap** | Robotu aşağıdan yukarı kurun: bacaklar, gövde, kollar, kafa, anten. Sıradaki parçaya basınca yerine uçar; tamamlanan robot canlanıp dans eder. Yetişkin'de yalnızca robotun rengindeki parça doğrudur. |
| **Mevsimler** | Ortadaki şeyin (kardan adam, lale, dondurma, sarı yaprak...) mevsimini seçin, doğru mevsim ağacına basın. Minik'te 2 mevsim, diğerlerinde 4. |
| **Işık Hafızası** | Renkli ışıklar sırayla yanıp nota çalar; aynı sırayla basın. Her doğru turda dizi bir uzar. Yetişkin'de 3 hata hakkı vardır. |
| **Bardak Oyunu** | Sihirbaz yıldızı (kalp, elmas) bir bardağın altına saklar ve bardakları karıştırır. Karıştırma bitince doğru bardağa basın. Minik 2, Çocuk 3, Yetişkin 4 bardak. |
| **Araba Yıkama** | Çamurlu arabanın lekelerine basıp köpükle ovun, sonra mavi DURULA düğmesine basın. Yetişkin'de bazı lekeler iki kez ovulur. |
| **Labirent** | Farenin yanındaki parlayan karelere basarak onu peynire ulaştırın; duvarlardan geçilmez. Minik'te yol hafifçe görünür. |
| **Dondurmacı** | Sipariş kartındaki tatları alttan üste sırayla külaha koyun (çilek, limon, çikolata...). Yetişkin'de kart birkaç saniye sonra kapanır, sıra hatırlanır. |
| **Kurbağa ile Sinek** | Uçan sineklere basın, kurbağa diliyle yakalasın. Çocuk ve Yetişkin'de arılara ve uğur böceklerine basılmaz; Yetişkin'de istenen renkteki sinekler. |
| **Oda Toplama** | Dağınık oyuncak, kitap ve çorapları yerine gönderin (sandık, raf, sepet). Çocuk'ta istenen grup, Yetişkin'de önce eşyaya sonra doğru yere basılır. |
| **Boncuk Örüntüsü** | İpteki boncuklar bir sırayla dizilmiş (kırmızı, mavi, kırmızı...). Sıradaki boncuğun kâsesine basın. Yetişkin'de şekil de önemlidir. |
| **Havai Fişek** | Gece şehrin üstüne yükselen fişeklere tepeye varmadan basın, gökyüzünde ışık çiçeği açsın. Çocuk ve Yetişkin'de yalnızca istenen renk. |
| **Taşıtlar Nereye?** | Ortadaki taşıtın gittiği yere basın: gökyüzü, deniz ya da yol (uçak, gemi, denizaltı, otobüs, bisiklet...). |
| **Gölge Eşleştir** | Duvarda bir hayvan gölgesi belirir; alttaki hayvanlardan gölgenin sahibine basın, gölge renklenir. Yetişkin'de gölge dönük ya da ters olabilir. |
| **Hangisi Farklı?** | Sahnede aynı nesneler dizilir, biri farklıdır. Minik'te bambaşka bir şey, Çocuk'ta başka bir meyve ya da hayvan, Yetişkin'de ters bakan ya da daha küçük/büyük olan. |
| **Yapboz** | Resimde eksik parçanın yeri yanıp söner; alttaki parçalardan uyanına basın. Minik 2×2, Çocuk 3×2, Yetişkin 3×3 ve iki eksik parça. |
| **Kuş Yuvası** | Dallardaki yuvalarda yavru kuşlar var. Ağzını açıp "cik cik" diyen yavruya basın, anne kuş ona solucan getirsin. Yetişkin'de aynı anda iki yavru acıkabilir ve bekleme süresi kısadır. |
| **Manav Alışverişi** | Resimli alışveriş listesindeki meyve ve sebzeleri istenen sayıda raftan alıp sepete atın; liste bitince kasada ödenir. |
| **Dur – Kalk** | Trafik ışığı yeşilken yere düşen yıldızlara basıp toplayın, kırmızıda heykel gibi durun. Kırmızıda basılan yıldız kaçar. |
| **Gezegenler** | Uzayda Güneş, Dünya, Mars, Satürn, Jüpiter, Ay ve Neptün. İstenen gezegene basınca roket oraya uçar, bayrak diker. Minik'te renk ve görünüşle sorulur. |
| **Sahilde Hazine** | Dalga çekilince ıslak kumda deniz yıldızları, kabuklar ve renkli taşlar belirir; yeni dalga gelmeden üstlerine basıp kovaya toplayın. Çocuk ve Yetişkin'de yalnızca istenen tür toplanır. |
| **Kelebek Kanatları** | Kelebeğin bir kanadı renkli, diğeri boyasız. Parlayan beneğin karşısındaki renkle aynı boya kovasına basın (ayna simetrisi). Kanatlar tamamlanınca kelebek uçar. |
| **Hayvan Yavruları** | Kaybolan yavru annesini arıyor; çevredeki anne hayvanlardan doğrusuna basın, kavuşsunlar. Minik 3, Çocuk 4, Yetişkin 6 anne. |
| **Çorap Eşleştir** | İpteki çorabın eşini yerdeki çoraplar arasında bulup üstüne basın. Çocuk ve Yetişkin'de renkler aynı, desenler farklı olabilir. |
| **Duygular** | Mutlu, üzgün, şaşkın, kızgın, uykulu, korkmuş yüzler. Minik'te "Mutlu yüzü bul!", Çocuk ve Yetişkin'de kısa bir olay anlatılır: "Nasıl hisseder?" |
| **Kaç Tane?** | Piknik örtüsündeki meyveleri sayın (her birine basınca sayı söylenir), sonra alttaki doğru sayı kartına basın. Minik 1–3, Çocuk 1–5, Yetişkin 3–9 ve iki tür meyve karışık. |
| **Otopark** | Girişteki arabayı kendi rengindeki park yerine gönderin. Yetişkin'de park yerleri numaralıdır ("Kırmızı araba dört numaraya"). |
| **Pasta Süsleme** | Ses "Pastaya üç mum koy!" der; istenen kâseye o kadar basın. Pasta bitince mumlar yanar, "İyi ki doğdun!" |
| **Hayvan Sesleri** | Ses bir hayvan sesi söyler ("Hav hav! Bu kimin sesi?"); sahnedeki doğru hayvana basın. Ortadaki hoparlöre basınca ses tekrarlanır. Minik'te hayvan adları doğru cevaptan sonra görünür. |
| **Çiçek Sulama** | Boynu bükük çiçeklere basın: kova su döker, çiçek dikleşip açar. Bütün bahçe açınca kelebek gelir. Çocuk ve Yetişkin'de iki basış gerekir; Yetişkin'de açan çiçekler zamanla yeniden susar. |
| **Büyük Küçük** | Aynı nesnenin farklı boyları rafta durur. Ses "Büyük elmaya bas!" ya da "En küçük balığa bas!" der. Minik 2, Çocuk 3, Yetişkin 4 boy; Yetişkin'de "en büyükten sonraki" de sorulur. |
| **Hayvan Besleme** | Ortada bir yiyecek belirir, ses "Havucu kim yer?" diye sorar. Doğru hayvana basın (havuç tavşana, kemik köpeğe, balık kediye, bal ayıya, tohum kuşa, sinek kurbağaya, ekmek ördeğe); hayvan afiyetle yer. |
| **Diş Fırçalama** | Kocaman bir ağızda mikroplu dişlere basın: fırça köpürtür, diş parlar. Minik'te tek basış, Çocuk ve Yetişkin'de iki basış gerekir; Yetişkin'de mikroplar başka dişe atlar. |
| **İtfaiyeci** | Binanın yanan pencerelerine basın: itfaiye hortumu su sıkar, alev söner. Bütün yangınlar sönünce çatıdaki kedi kurtarılır. Yetişkin'de sönmeyen alev yan pencereye sıçrar. |
| **Şekil Avı** | Halıdaki ahşap şekil bloklarından ses hangisini isterse ("Üçgene bas!") ona basın; blok oyuncak kutusuna zıplar. Minik'te 3 şekil, Çocuk'ta 5 şekil, Yetişkin'de renk ve şekil birlikte istenir ("Mavi yıldız"). |
| **Hava Durumu** | Pencereden havaya bakın (güneşli, yağmurlu, karlı) ve çocuğu havaya uygun giydirin: şemsiye, çizme, bere, mont, güneş gözlüğü... Yanlış eşyada ses nedenini söyler. |
| **Sebze Bahçesi** | Tarladaki sebzelerden istenene (havuç, turp, pancar, soğan, patates, mısır) basın; sebze topraktan çıkıp el arabasına uçar, yerine yenisi büyür. Yetişkin'de sayı da istenir ("Üç patates çek"). |
| **Balık Tutma** | Gölde renkli balıklar yüzer. Ses bir renk ister ("Sarı balığı tut!"); o balığın üstüne basınca ağ iner, balık kovaya uçar. Minik'te her balık sayılır. Yetişkin'de "iki mavi balık" gibi sayı da istenir, balıklar ayaktan kaçar. |
| **Gökkuşağı** | Yağmurdan sonra boya kovalarına sırayla basın: kırmızı, turuncu, sarı, yeşil, mavi, lacivert, mor. Her renk gökkuşağına bir şerit ekler, bitince güneş açar. Yetişkin'de kovalar yer değiştirir. |
| **Sayı Treni** | Çimende dağılmış numaralı vagonlara sırayla basın (1, 2, 3...). Vagonlar trene takılır, tren düdük çalıp yola çıkar. Minik 3, Çocuk 5, Yetişkin 7 vagon. |
| **Hayvan Evleri** | Ortada bir hayvan belirir, ses "Köpek nerede yaşar?" diye sorar. Doğru evin (kulübe, mağara, göl, yuva, kovuk, toprak yuva, sepet) üstüne basın: hayvan evine yürür, sesini çıkarır. Minik'te 4 saniye sonra doğru ev parlar. |
| **Kardan Adam** | Kenarlardaki yığınlardan sıradaki parçaya basın: büyük top, orta top, kafa, gözler, havuç, kollar, atkı, şapka. Bitince kardan adam el sallar. Yetişkin'de atkı ve şapka rengi siparişe göre seçilir. |
| **Roket Yolculuğu** | Uzayda süzülen yeşil yakıt kapsüllerine basın. Depo dolunca hep birlikte "üç, iki, bir, kalkış" sayılır, roket bir gezegene uçar ve ses gezegeni tanıtır. Göktaşlarına basılmaz. |
| **Deniz Temizliği** | Denizde yüzen çöplere basın: temizlik teknesinin ağına uçar, su berraklaşır, yeni balıklar ve deniz kaplumbağası gelir. Balıklara basılmaz. Yetişkin'de ses bir çöp türü ister. |
| **Yıldız Resmi** | Gece gökyüzünde numaralı yıldızlar. Sıradaki yıldıza basın; yıldızlar ışıklı çizgiyle birleşir, sonunda bir resim belirir (çadır, ev, kalp, roket, balık...). Minik'te yalnız sıradaki yıldız parlar. Yetişkin'de yanlış yıldız puan düşürür. |
| **Meyve Sepeti** | Ses ne isterse onu toplayın: "Üç elma topla!". Meyveye basınca sepete uçar ve sesli sayılır. Minik'te her meyve sayılır. Yetişkin'de 2-5 adet ve süre vardır. |
| **Trafik Lambası** *(yeni, hareket)* | Yaya geçidinden karşıya geçin: yeşilde yürüyün, kırmızıda heykel gibi durun; kırmızıda arabalar geçer. Kırmızıda kıpırdamadan duran puan alır. Yetişkin'de kırmızıda kıpırdayan başa döner. |
| **Dinozor İzleri** | Çamurlu ormanda parlayan dev ayak izine basın: iz çamura gömülür, sıradaki parlar. İzlerin sonunda yuvadaki yumurtadan yavru dinozor çıkar. Minik'te yol kısadır ve her adım sayılır. Yetişkin'de iz 3,5 saniyede basılmazsa yol baştan başlar. |
| **Boyama Kitabı** | Yerde kocaman bir boyama sayfası (ev, kelebek, gemi). Çocuk ve Yetişkin'de önce alttaki boya kovasına, sonra ses hangi parçayı istiyorsa ona basılır; boya bastığınız yerden yayılır. Minik'te kova yoktur, basılan parça kendi rengine boyanır. |
| **Arı Bahçesi** | Tomurcuğa basınca çiçek açar; arılar çiçeklerden bal toplayıp kovana taşır, kelebekler konar. Çocuk 2. etaptan sonra ve Yetişkin'de ses bir renk ister ("Mor çiçeği aç!"). |
| **Ateşböceği Gecesi** | Ay ışığında bir çayır. Süzülen ateşböceğinin yanına basın: kavanoza uçar, kavanoz her yakalanışta daha çok parlar. Minik'te ateşböcekleri yavaş ve hep yanıktır, her biri sayılır. Çocuk 2. etaptan sonra ve Yetişkin'de yanıp sönerler; yalnız yanarken yakalanırlar. |
| **Sonbahar Yaprakları** | Yaprak yığınlarına basın: yapraklar havalanıp dağılır. Altından palamut çıkarsa sincaba uçar; mantar ya da uyuyan kirpi de çıkabilir. Minik'te her yığında palamut vardır ve tek basış yeter. |
| **Su Birikintisi** *(yeni, zıplama)* | Yağmurlu sokakta lastik ördeğin yüzdüğü birikintiye zıplayın: su sıçrar, ördek başka birikintiye kaçar. Minik'te her birikinti sayılır. Yetişkin'de iki ördek ve süre vardır. |
| **Köstebek Yakala** | Toprak kıpırdar, köstebek kafasını çıkarır: tümseğine basın, “Cee!”. Altın baretli köstebek bonus verir. Çocuk ve yetişkinde bazen kirpi çıkar; ona basmayın, dikenli! Minik'te tek köstebek uzun bekler ve el sallar. |
| **Ritim Arenası** | Kart halkaya geldiğinde dansçının hareketini yapın: iki kol yukarı, sol kol, sağ kol, kolları yana aç, çömel, zıpla, sola adım, sağa adım. 1–2 kişi oynanır. **🪑 Oturarak mod** yalnız kol hareketlerini kullanır. |
| **Aile Düellosu** | Mavi oyuncu solda, turuncu oyuncu sağda kendi meyvelerini toplar. *Yarış* ya da *Takım* modu seçilebilir. İki oyuncu birbirine karışırsa oyun puanı bir an dondurur ve “Bir an durun” uyarısı verir. |

Kamera yokken oyunlar **fare/dokunmatik (test)** modunda da oynanır. Aile Düellosu'nda ekranın sol yarısı mavi oyuncuya, sağ yarısı turuncu oyuncuya aittir.

**Kamera kesilirse** oyun kendiliğinden duraklar ve panelde uyarı görünür. Kamerayı kontrol edip **⏵ Devam** düğmesine basın.

## 7. Gece modu
Gece modunda kamera kullanılmaz. 12 atmosfer vardır: Ay Işığı Şatosu, Ateşböceği Ormanı, Sakin Koy, Kar Masalı, Yağmurlu Orman, Kuzey Işıkları, Yıldız Yolculuğu, Mavi Derinlik, Şömine Başında, Yağmurlu Şehir, Dilek Fenerleri ve Ay Bahçesi. Ayarlayabilecekleriniz:
- Parlaklık, hareket ve doğa sesi düzeyi.
- 4 çerçeve: yok, klasik, kemer, yuvarlak.
- Otomatik sahne değişimi.
- **Uyku zamanlayıcısı:** 15, 30, 45, 60, 90 veya 120 dakika. Süre dolunca görüntü ve ses yavaşça kararır, sahne siyah kalır.
- **Kendi resminiz/videonuz:** PNG, JPG, WEBP, MP4 veya WEBM dosyası seçebilirsiniz.

> Projektör kendiliğinden **kapanmaz**. Uygulama projektörün gücünü kontrol edemez. Gece bitince projektörü kendi düğmesinden ya da kumandasından kapatın.

## 8. Güvenlik
- Oyun alanında kaygan halı, kablo ya da sert ve köşeli eşya olmasın. Çocuklar çorapla değil, kaymayan çorap ya da çıplak ayakla oynasın.
- Küçük çocuklar yalnızca yetişkin gözetiminde oynasın. Projektör ışığına doğrudan bakılmasın.
- Acil bir durumda panelde **⏸ Duraklat** ya da **⬛ Siyah** düğmesine basın.

## 9. Sorun giderme
| Belirti | Çözüm |
|---|---|
| Uygulama ya da kamera açılmıyor, bilgisayarda ses yok | Windows ses servisi kilitlenmiş olabilir. Logitech C170 kameranın mikrofonu bu soruna yol açabiliyor. Yönetici PowerShell'de `Araclar\c170_mikrofon_kapat.ps1` dosyasını çalıştırın ya da bilgisayarı yeniden başlatın. |
| “Yalnız bir ekran bulundu” | Projektör kablosunu kontrol edin ve Win+P → Genişlet seçin. |
| Oyunlar yanlış ekranda | Projeksiyon sekmesinden doğru ekranı seçin. |
| Kamera açılmıyor, erişim hatası veriyor | Windows Ayarlar → Gizlilik ve güvenlik → Kamera bölümünde “Kamera erişimi” ve “Masaüstü uygulamalarının kameranıza erişmesine izin verin” açık olsun. Kamerayı kullanan diğer programları (Teams, Zoom vb.) kapatın. |
| Kamera listesinde yalnız telefon kameraları var | USB kamerayı başka bir porta takıp ↻ düğmesine basın. |
| Kalibrasyon “nokta görülmedi” diyor | Odayı karartın, kameranın tüm alanı gördüğünden emin olun, alanı boşaltın. Olmazsa Elle 4 köşe kalibrasyonu yapın. |
| Basmalar algılanmıyor ya da kayıyor | Önizlemedeki mavi çerçeve projeksiyonla örtüşmüyorsa kalibrasyonu yenileyin, sonra ⭐ Ayak hizalama yapın. Oda ışığını açın. “Ayak işaretlerini göster” ile kontrol edin. |
| Çocuğun gölgesi topun, yazının ya da hedefin üstüne düşüyor | **Kamera ve Kalibrasyon** sekmesinde, Giriş modu altındaki “Zemin oyunlarını 180° çevir” kutusu işaretli olsun (varsayılan). Çocuk projektöre dönük oynar, gölgesi arkasına düşer. Tek bir oyun için Oyunlar sekmesindeki **↻ 180°** düğmesini kullanın. |
| Görüntü takılıyor, kare hızı düşük | Oda karanlıksa kamera pozlamayı uzatır. Işığı açın. |
| Sesli yönerge yok | Ayarlar → Zaman ve dil → Konuşma bölümünden Türkçe ses paketini (Microsoft Tolga) kurun. |

Günlük dosyaları `%LOCALAPPDATA%\MKUTeknoloji\InteractivePlay\logs` klasöründedir. Bu dosyalarda kamera görüntüsü yoktur.
