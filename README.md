# MKU Interactive Play

Projeksiyonla zemine yansıtılan ve kamerayla hareket algılayan **135 oyun ve etkileşimli deneyim** ile **12 gece atmosferi** içeren Türkçe bir Windows uygulaması. Yalnız kurulum dosyasını indirmek için internet gerekir; program internetsiz çalışır. Kamera görüntüsü kaydedilmez ve hiçbir yere gönderilmez.

![Melodi Bahçesi](docs/screens/piano_child.png)

## Hızlı kurulum

### 1. Kurulum dosyasını indirin
**➡️ [MKU_Interactive_Play_2.27.1.zip dosyasını indir](https://github.com/MKUCAR/mku-interactive-play/releases/download/v2.27.1/MKU_Interactive_Play_2.27.1.zip)** (yaklaşık 300 MB)

GitHub hesabı ya da giriş gerekmez; bağlantıya tıklayınca indirme başlar.

> Sayfadaki yeşil **Code → Download ZIP** düğmesini kullanmayın. O, programı kurmayan kaynak kodudur.

### 2. Kurun
1. İndirdiğiniz ZIP dosyasına sağ tıklayıp **Tümünü ayıkla** deyin.
2. Açılan klasörde **`setup.cmd`** dosyasını çift tıklayın.
3. Windows “bilgisayarınızı korudu” uyarısı verirse **Ek bilgi → Yine de çalıştır** deyin. Uyarının nedeni programın ücretli bir dijital imzasının olmamasıdır.
4. Sorulan soruda **Evet** deyin. Yönetici izni gerekmez. Bitince masaüstünde **MKU Interactive Play** kısayolu oluşur.

## Gerekenler
- Windows 10 veya 11 (64 bit), önerilen 8 GB RAM. Ayrı ekran kartı önerilir, zorunlu değildir.
- Projektör (HDMI), USB kamera (tercihen en az 90° geniş açılı) ve hoparlör.
- En az 2,5 × 1,5 m boş ve kaymayan zemin.

Kamera ve projektör olmadan da programı açıp oyunları **fareyle** deneyebilirsiniz.

## İlk kullanım (yaklaşık 5 dakika)
1. Projektörü bağlayın, klavyede **Win + P → Genişlet** seçin.
2. Kamerayı projeksiyon alanının tamamını görecek şekilde yüksekçe bir yere **sabitleyin**. Oda ışığı açık kalsın.
3. Programı açın. **Projeksiyon** sekmesinde projektörü seçin.
4. **Kamera ve Kalibrasyon** sekmesinde kamerayı seçip **📷 Kamerayı aç** düğmesine basın.
5. Herkes kameranın görüş alanından çıksın, **✨ Otomatik kalibrasyon** düğmesine basın. Yaklaşık 1 dakika sonra **✓ Kalibrasyon tamam** yazmalı.
6. **⭐ Ayak hizalama:** oyuncu 5 yıldıza sırayla basıp her birinde 3–4 saniye kıpırdamadan dursun.
7. Giriş modunu **Kamera ile oyna** yapın. **Oyunlar** sekmesinde profil (Minik / Çocuk / Yetişkin) ve oyun seçip **▶ Başlat** düğmesine basın. İlk oyun olarak **Balon Adası** önerilir.

Kamera ya da projektör yerinden oynarsa 5. ve 6. adımları tekrarlayın.

## Sorun olursa
| Belirti | Çözüm |
|---|---|
| Kamera açılmıyor | Windows **Ayarlar → Gizlilik ve güvenlik → Kamera** bölümünde masaüstü uygulamalarına izin verin. Teams, Zoom gibi programları kapatın. |
| Kalibrasyon tamamlanamadı | Alanı boşaltın, kameranın bütün alanı gördüğünü kontrol edip yeniden deneyin. Olmazsa **✋ Elle 4 köşe** kullanın. |
| Basmalar kayıyor | Kalibrasyonu ve ayak hizalamayı yenileyin. |
| Karanlıkta algılamıyor | Oda ışığını açın. |
| Sesli yönerge yok | Windows'a Türkçe ses paketini (Microsoft Tolga) kurun. |

**Kaldırma:** Ayarlar → Uygulamalar → MKU Interactive Play → Kaldır.

Ayrıntılar: [Kullanım Kılavuzu](docs/USER_GUIDE_TR.md) · [Bilinen sorunlar](docs/KNOWN_ISSUES.md) · [Değişiklikler](docs/CHANGELOG.md)

## Bilmeniz gerekenler
- Küçük çocuklar yalnız yetişkin gözetiminde oynamalıdır.
- Oyunların çoğu otomatik testlerden geçti, ancak gerçek kamera ve projektörle henüz denenmedi. Yetişkinlerde ve iki kişilik oyunlarda algılama gerçek kamerayla doğrulanmadı.

## Kaynak koddan çalıştırma (geliştiriciler için)
Python 3.12 (64 bit) gerekir.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.lock
.venv\Scripts\python.exe app\main.py
```

Paketleme: `pyinstaller packaging/mku.spec --noconfirm --distpath build/dist --workpath build/work`, ardından `python packaging/prune.py build/dist/MKUInteractivePlay` ve `python tools/make_release.py`.

Tüm hakları saklıdır. Üçüncü taraf bileşenlerin lisansları kurulum paketindeki `LISANSLAR.txt` dosyasındadır. © MKU Teknoloji
