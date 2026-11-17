/** Deep links used by the home-screen widgets: nudge://add, nudge://reminder/<id>, nudge://habit/<id>. */
export const linking = {
  prefixes: ['nudge://'],
  config: {
    screens: {
      Main: '',
      Add: { path: 'reminder/:id', alias: ['add'] },
      Habit: 'habit/:id',
    },
  },
};
