import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, ui } from '../theme';

const SLIDES: { title: string; body: string }[] = [
  {
    title: 'Selamat datang di NEXSENSE',
    body: 'Ghost Hunt Lab dari Scorpio Boyz Nex: alat investigasi transparan yang mengubah HP lo jadi laboratorium sensor — magnet, gerak, tekanan, cahaya, kamera malam, dan perekam EVP. Kami menjual metode dan data, bukan hantu.',
  },
  {
    title: 'Jujur sejak awal',
    body: 'NEXSENSE mengukur perubahan lingkungan terhadap baseline ruangan. Ia bukan detektor jin atau hantu — skor tinggi berarti ada yang berubah, dan panel “Jelaskan Ini” menunjukkan penyebab biasa paling mungkin. Mode bank kata adalah simulasi hiburan berlabel jelas.',
  },
  {
    title: 'Cara mulai',
    body: 'Letakkan HP diam di meja, kalibrasi baseline 30 detik di tab Lab, lalu mulai sesi. Jelajahi tab Kamera untuk deteksi gerakan, EVP untuk rekaman suara, dan Jurnal untuk ekspor data. Semua data lokal di HP lo.',
  },
];

interface Props {
  onDone: () => void;
}

export default function OnboardingScreen({ onDone }: Props): React.JSX.Element {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index] ?? SLIDES[0]!;
  const last = index === SLIDES.length - 1;

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.brand}>SCORPIO BOYZ NEX</Text>
      <Text style={ui.title}>NEXSENSE</Text>
      <View style={[ui.card, { marginTop: 24 }]}>
        <Text style={styles.slideTitle}>{slide.title}</Text>
        <Text style={ui.bullet}>{slide.body}</Text>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      </View>
      <Pressable
        style={ui.button}
        onPress={() => (last ? onDone() : setIndex(index + 1))}
        accessibilityRole="button"
      >
        <Text style={ui.buttonText}>{last ? 'Mulai investigasi' : 'Lanjut'}</Text>
      </Pressable>
      {!last ? (
        <Pressable style={ui.buttonSecondary} onPress={onDone} accessibilityRole="button">
          <Text style={ui.buttonText}>Lewati</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  slideTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 8 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.border },
  dotActive: { backgroundColor: COLORS.cyan },
});
