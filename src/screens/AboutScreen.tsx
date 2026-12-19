import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ui } from '../theme';

interface Props {
  onClose: () => void;
}

export default function AboutScreen({ onClose }: Props): React.JSX.Element {
  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.brand}>SCORPIO BOYZ NEX</Text>
      <Text style={ui.title}>Tentang & Etika</Text>

      <Text style={ui.sectionTitle}>Apa itu NEXSENSE</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          NEXSENSE adalah laboratorium investigasi anomali: ia mengukur sensor HP (magnetometer,
          akselerometer, giroskop, barometer, cahaya, kamera, mikrofon) dan membandingkannya
          dengan baseline ruangan yang lo kalibrasi sendiri.
        </Text>
        <Text style={ui.bullet}>
          Aplikasi ini BUKAN detektor jin, hantu, atau roh. Belum ada teknologi yang terbukti bisa
          mendeteksi makhluk gaib, dan kami tidak akan mengklaim sebaliknya. Skor tinggi selalu
          punya penjelasan biasa yang lebih mungkin — panel “Jelaskan Ini” membantu mencarinya.
        </Text>
        <Text style={ui.bullet}>
          Mode bank kata adalah simulasi hiburan yang dilabeli jelas, bukan komunikasi roh.
        </Text>
      </View>

      <Text style={ui.sectionTitle}>Keselamatan</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          • Karbon monoksida (CO) dari kompor/pemanas rusak tidak berbau dan bisa menyebabkan
          pusing, halusinasi, dan rasa “diawasi”. Kalau satu rumah merasa aneh bersamaan, keluar,
          buka ventilasi, dan periksa sumber api — jangan investigasi dulu.
        </Text>
        <Text style={ui.bullet}>
          • Jangan masuk properti orang, bangunan kosong, atau area terlarang tanpa izin. Itu
          melanggar hukum dan berbahaya secara fisik.
        </Text>
        <Text style={ui.bullet}>
          • Investigasi malam: bawa teman, senter cadangan, dan beri tahu orang rumah. Jangan
          menakut-nakuti anak atau orang yang sedang berduka.
        </Text>
        <Text style={ui.bullet}>
          • Kalau pengalaman mengganggu tidur atau pikiran berkepanjangan, bicara dengan tenaga
          kesehatan/psikolog dan pemuka agama yang lo percaya — keduanya bisa jalan bersama.
        </Text>
      </View>

      <Text style={ui.sectionTitle}>Privasi</Text>
      <View style={ui.card}>
        <Text style={ui.bullet}>
          • Semua data sesi, rekaman EVP, dan video tersimpan lokal di HP ini. Tidak ada akun,
          tidak ada server, tidak ada unggahan otomatis.
        </Text>
        <Text style={ui.bullet}>
          • Kamera dan mikrofon hanya aktif saat lo membuka tabnya dan menekan tombol rekam.
          Foto analisis gerakan tidak disimpan.
        </Text>
        <Text style={ui.bullet}>
          • Merekam orang lain tanpa izin bisa melanggar hukum dan etika — minta izin dulu.
        </Text>
      </View>

      <Pressable style={ui.button} onPress={onClose} accessibilityRole="button">
        <Text style={ui.buttonText}>Kembali</Text>
      </Pressable>
      <Text style={ui.footer}>Silent. Loyal. Next. — Scorpio Boyz Nex</Text>
    </ScrollView>
  );
}
