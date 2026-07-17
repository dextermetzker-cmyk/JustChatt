# SecureChat - Glitch.com Bulut Dağıtım Rehberi

Uygulamayı bilgisayarınızdan tamamen bağımsız olarak internette 7/24 ücretsiz çalıştırmak için Glitch.com kullanacağız. Glitch'te SQLite veritabanı kalıcı kalacaktır ve hiçbir veri silinmeyecektir.

## Adım 1: Kodları GitHub'a Yükleyin
Glitch, kodları doğrudan GitHub'dan tek tıkla çekebilir.
1. [GitHub](https://github.com/) sitesine girin ve ücretsiz bir hesap açın.
2. Sağ üstten "+" butonuna tıklayıp **New repository** (Yeni Depo) seçeneğine tıklayın.
3. Depoya `JustChatt` ismini verin ve **Create repository** deyin.
4. Bu klasördeki (`JustChatt` klasörü) dosyaları sürükleyip bırakarak depoya yükleyin. 
   *(Önemli: Bilgisayarındaki `node_modules` klasörlerini kesinlikle yükleme, onlar zaten sunucuda otomatik kurulacak! Klasörde oluşturduğum `.gitignore` dosyası bunu engeller, elle yüklüyorsan sadece `node_modules` dışındakileri yükle).*

## Adım 2: Glitch.com Üzerinde Kurulum
1. [Glitch.com](https://glitch.com/) adresine git ve ücretsiz bir hesap aç (GitHub ile giriş yapabilirsin).
2. Sağ üstte bulunan **New Project** butonuna tıkla.
3. Açılan listeden en alttaki **Import from GitHub** seçeneğini seç.
4. Çıkan kutuya oluşturduğun GitHub deposunun adresini yapıştır (Örn: `https://github.com/kullanici_adin/JustChatt`) ve OK de.
5. Glitch kodları çekecek ve arka planda kurulumu (indirme ve derleme işlemlerini) otomatik yapacaktır. Bu işlem 1-2 dakika sürebilir.

## Adım 3: Sohbeti Gizli Yapın (Telegram Gibi)
Sitenin kodlarını ve veritabanını dışarıdan kimsenin görmemesi için:
1. Glitch editöründe sol üst köşedeki proje ismine tıkla.
2. Açılan menüden **Settings** -> **Make Project Private** seçeneğini işaretle. 
   *(Artık kodlarını kimse göremez, sadece siteyi kullanabilirler!)*

## Adım 4: Canlı Sohbet
Kurulum bittiğinde Glitch editörünün en altında bulunan **Share** butonuna tıkla.
- **Live Site** sekmesindeki link senin sitenin adresidir (Örn: `https://justchatt.glitch.me`).
- Bu adresi arkadaşına yolla. Tarayıcıdan girin, üye olun, arkadaş ekleşin ve tamamen şifreli sohbetin tadını çıkarın!
