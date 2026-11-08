import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

const DialogContext = createContext({ confirm: async () => false, notify: async () => {} });
export const useDialog = () => useContext(DialogContext);

/**
 * In-app replacement for Alert.alert / window.confirm (suite spec §8).
 * confirm({ title, message, confirmLabel, destructive, cancelLabel }) → Promise<boolean>
 * notify({ title, message, actionLabel }) → Promise<void>
 */
export function DialogProvider({ children }) {
  const { colors, fonts } = useTheme();
  const [dialog, setDialog] = useState(null);
  const pending = useRef(null);

  const settle = useCallback((value) => {
    const resolve = pending.current;
    pending.current = null;
    setDialog(null);
    resolve?.(value);
  }, []);

  // A dialog still open when the provider unmounts counts as cancelled.
  useEffect(() => () => pending.current?.(false), []);

  const open = useCallback((d) => new Promise((resolve) => {
    pending.current?.(d.kind === 'notify' ? undefined : false);
    pending.current = resolve;
    setDialog(d);
  }), []);

  const confirm = useCallback((o) => open({ kind: 'confirm', cancelLabel: 'Cancel', ...o }), [open]);
  const notify = useCallback((o) => open({ kind: 'notify', actionLabel: 'OK', ...o }).then(() => undefined), [open]);
  const cancelValue = dialog?.kind === 'notify' ? undefined : false;

  return (
    <DialogContext.Provider value={{ confirm, notify }}>
      {children}
      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => settle(cancelValue)} statusBarTranslucent>
        {dialog ? (
          <View accessibilityViewIsModal style={styles.root}>
            <Pressable accessibilityLabel="Dismiss dialog" onPress={() => settle(cancelValue)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(28,27,24,0.4)' }]} />
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text accessibilityRole="header" style={{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, color: colors.text }}>{dialog.title}</Text>
              {dialog.message ? <Text style={{ fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.textMuted, marginTop: 8 }}>{dialog.message}</Text> : null}
              <View style={styles.actions}>
                {dialog.kind === 'confirm' ? (
                  <Pressable accessibilityRole="button" onPress={() => settle(false)} hitSlop={8} style={styles.textBtn}>
                    <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: colors.textMuted }}>{dialog.cancelLabel}</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={dialog.kind === 'confirm' ? dialog.confirmLabel : dialog.actionLabel}
                  onPress={() => settle(dialog.kind === 'confirm' ? true : undefined)}
                  style={[styles.fillBtn, { backgroundColor: dialog.destructive ? colors.danger : colors.primary }]}
                >
                  <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: '#FFFFFF' }}>{dialog.kind === 'confirm' ? dialog.confirmLabel : dialog.actionLabel}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </DialogContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, borderRadius: 20, borderWidth: 1, padding: 20 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginTop: 20 },
  textBtn: { paddingHorizontal: 12, paddingVertical: 12 },
  fillBtn: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, minWidth: 88, alignItems: 'center' },
});
