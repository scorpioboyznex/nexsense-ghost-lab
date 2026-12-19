import React, { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, ui } from '../theme';
import { WORD_BANK, pickSimulatedWord } from '../words';

interface Props {
  /** Nilai sensor terkini untuk memilih kata (deterministik). */
  sensorValue: number;
}

export default function SimulationScreen({ sensorValue }: Props): React.JSX.Element {
  const [word, setWord] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const saltRef = useRef(0);

  const ask = useCallback((): void => {
    saltRef.current += 1;
    const next = pickSimulatedWord(sensorValue, saltRef.current);
    setWord(next);
    setHistory((prev) => [next, ...prev].slice(0, 12));
  }, [sensorValue]);

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Simulasi Bank Kata</Text>
      <Text style={[ui.warnLabel, { marginTop: 12 }]}>
        Simulasi hiburan — kata dipilih dari bank kata berdasarkan perubahan sensor, bukan
        komunikasi roh.
      </Text>
      <Text style={ui.honest}>
        Ini permainan ala spirit box: {WORD_BANK.length} kata Bahasa Indonesia dan folklore
        Nusantara dipilih dengan rumus matematika dari pembacaan sensor. Nilai sensor yang sama
        selalu menghasilkan kata yang sama — bukti ini fungsi biasa, bukan entitas yang berbicara.
        Jangan mengambil keputusan hidup dari kata simulasi.
      </Text>

      <View style={[ui.card, { marginTop: 16, alignItems: 'center' }]}>
        {word ? (
          <Text style={styles.word}>“{word}”</Text>
        ) : (
          <Text style={ui.bullet}>Tekan tombol untuk mengambil kata simulasi.</Text>
        )}
        <Pressable style={ui.button} onPress={ask} accessibilityRole="button">
          <Text style={ui.buttonText}>Ambil kata simulasi</Text>
        </Pressable>
      </View>

      {history.length > 0 ? (
        <>
          <Text style={ui.sectionTitle}>Riwayat kata sesi ini</Text>
          <View style={ui.card}>
            <Text style={ui.bullet}>{history.join(' · ')}</Text>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  word: { color: COLORS.text, fontSize: 40, fontWeight: '900', textAlign: 'center', marginVertical: 12 },
});
