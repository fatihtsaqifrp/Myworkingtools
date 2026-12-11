# Fatih Working Tools untuk Android dan iOS

Aplikasi Android dan iOS membuka deployment produksi Fatih Working Tools yang sama di Render. Setelah perubahan di `main` berhasil dideploy, versi web terbaru dimuat otomatis saat aplikasi dibuka lagi. Jika aplikasi sedang terbuka, web juga menjalankan pemeriksaan pembaruan PWA di WebView yang mendukungnya. Gunakan tombol **Muat ulang** bila ingin menyegarkan halaman. Perubahan pada aplikasi native sendiri memerlukan paket baru.

Aplikasi memerlukan internet untuk memuat web dan memakai layanan server. Catatan, template, dan pengaturan yang disimpan lokal di aplikasi berada di penyimpanan aplikasi masing-masing. Gunakan fitur **Backup Lokal** di web untuk memindahkan data antara browser dan aplikasi. Android memerlukan Android 10 atau yang lebih baru dan Android System WebView terbaru. iPhone dan iPad memerlukan iOS/iPadOS 17 atau yang lebih baru.

## Unduh paket

Pilih run yang sukses di [GitHub Actions](https://github.com/fatihtsaqifrp/Myworkingtools/actions/workflows/mobile.yml) dan unduh **Android-APK** atau **iOS-IPA** dari bagian **Artifacts**. Build dipicu oleh push ke `feat/mobile-apps` dan, setelah workflow masuk ke `main`, oleh push ke `main`. Paket perubahan web dapat dipakai langsung lewat aplikasi yang sudah terpasang setelah Render menyelesaikan deploy.

- `FatihWorkingTools-debug.apk` bisa dipasang langsung di perangkat Android untuk pengujian. APK release menggunakan keystore yang sama pada setiap build agar pembaruan APK bisa dipasang di atas versi yang ada.
- `FatihWorkingTools-unsigned.ipa` berisi build untuk perangkat iOS. Pemasangan memerlukan versi bertanda tangan Apple. Jika signing ad hoc dikonfigurasi, workflow menghasilkan `FatihWorkingTools-ad-hoc.ipa` yang dapat dipasang pada perangkat yang tercantum di provisioning profile.
- Untuk cetak PDF di Android, simpan PDF ke perangkat dan buka dari aplikasi pembaca PDF yang mendukung pencetakan.

## Build lokal

Android memakai JDK 17 serta Android SDK Platform 36 dan Build Tools 35.0.0.

```sh
cd mobile/android
./gradlew :app:assembleDebug :app:lintDebug
```

APK ada di `app/build/outputs/apk/debug/app-debug.apk`. Untuk iOS, buka `mobile/ios/WorkingTools.xcodeproj` di Xcode lengkap atau jalankan perintah di bawah dari root repo. Saat mengubah target atau daftar file, jalankan `xcodegen generate --spec mobile/ios/project.yml` dan commit hasilnya.

```sh
mkdir -p mobile/artifacts
bash mobile/ios/build-ipa.sh mobile/artifacts
```

## Signing GitHub Actions

| Platform | Secrets | Hasil |
| --- | --- | --- |
| Android | `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | APK release |
| iOS | `IOS_CERTIFICATE_B64`, `IOS_CERTIFICATE_PASSWORD`, `IOS_PROFILE_B64`, `IOS_TEAM_ID` | IPA ad hoc |

Nilai Base64 Android berasal dari keystore. Signing iOS memakai sertifikat Apple Distribution beserta private key dalam `.p12` dan profile ad hoc untuk bundle ID `id.fatihtsaqif.workingtools`. Gunakan GitHub Secrets untuk menyimpan semua nilai tersebut.
