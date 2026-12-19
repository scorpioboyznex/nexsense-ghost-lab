import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SessionRecord, sessionSummary, sessionToCsv } from '../storage';
import { ui } from '../theme';

interface Props {
  sessions: SessionRecord[];
}

export default function JournalScreen({ sessions }: Props): React.JSX.Element {
  const [notice, setNotice] = useState<string | null>(null);

  const exportCsv = useCallback(async (session: SessionRecord): Promise<void> => {
    try {
      const uri = `${FileSystem.documentDirectory}nexsense-sesi-${session.id}.csv`;
      await FileSystem.writeAsStringAsync(uri, sessionToCsv(session));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'text/csv' });
      } else {
        setNotice(`CSV tersimpan di ${uri}`);
      }
    } catch {
      setNotice('Ekspor CSV gagal di perangkat ini.');
    }
  }, []);

  const shareSummary = useCallback(async (session: SessionRecord): Promise<void> => {
    try {
      await Share.share({ message: sessionSummary(session) });
    } catch {
      setNotice('Berbagi ringkasan gagal di perangkat ini.');
    }
  }, []);

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.content}>
      <Text style={ui.title}>Jurnal Sesi</Text>
      <Text style={ui.honest}>
        Semua sesi tersimpan lokal di HP ini, tidak dikirim ke server mana pun. Ekspor CSV berisi
        cuplikan skor, lonjakan sensor, dan kejadian gerakan kamera dengan cap waktu.
      </Text>

      {notice ? <Text style={ui.notice}>{notice}</Text> : null}

      {sessions.length === 0 ? (
        <View style={[ui.card, { marginTop: 16 }]}>
          <Text style={ui.bullet}>
            Belum ada sesi tersimpan. Mulai sesi dari tab Lab, investigasi, lalu akhiri sesi untuk
            menyimpannya di sini.
          </Text>
        </View>
      ) : (
        sessions.map((session) => {
          const gerakan = session.spikes.filter((s) => s.kind === 'gerakan').length;
          return (
            <View key={session.id} style={[ui.card, { marginTop: 14 }]}>
              <Text style={ui.cardTitle}>
                {new Date(session.startedAt).toLocaleString('id-ID')}
              </Text>
              <Text style={ui.bullet}>Skor anomali puncak: {session.peakScore}/100</Text>
              <Text style={ui.bullet}>
                Lonjakan sensor: {session.spikes.length - gerakan} · Gerakan kamera: {gerakan}
              </Text>
              <Text style={ui.bullet}>Cuplikan data: {session.samples.length} titik</Text>
              <Pressable onPress={() => shareSummary(session)} accessibilityRole="button">
                <Text style={ui.link}>Bagikan ringkasan sesi</Text>
              </Pressable>
              <Pressable onPress={() => exportCsv(session)} accessibilityRole="button">
                <Text style={ui.link}>Ekspor CSV</Text>
              </Pressable>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
