import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Screen } from '../components/Screen';
import { Card } from '../components/Card';
import { colors } from '../theme';

const SECTIONS = [
  {
    title: 'Recovery',
    text:
      'Each morning we compare your heart rate variability and resting heart rate with your own average over the last 30 days. Higher HRV and a lower resting heart rate than usual mean your body has bounced back. HRV counts for 55% of the score, resting heart rate for 20% and last night\'s sleep for 25%. Green is 67% and up, yellow is 34% to 66%, and red is below 34%.',
  },
  {
    title: 'Strain',
    text:
      'Strain measures how hard your heart worked during the day, on a scale from 0 to 21. Minutes in higher heart rate zones count more, and steps add a little. The scale is a curve, so going from 18 to 19 takes far more effort than going from 8 to 9.',
  },
  {
    title: 'Sleep',
    text:
      'Your sleep score is the hours you slept divided by the hours you needed. The need starts at 7 and a half hours, and grows after a hard day and when you owe sleep from earlier nights.',
  },
  {
    title: 'Where the data comes from',
    text:
      'Everything is computed on your phone from Apple Health data. These are our own formulas, so the numbers will differ from other apps.',
  },
];

export function AboutScreen() {
  return (
    <Screen topInset={false}>
      {SECTIONS.map((s) => (
        <Card key={s.title} title={s.title}>
          <Text style={styles.text}>{s.text}</Text>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ text: { color: colors.text, fontSize: 15, lineHeight: 22 } });
