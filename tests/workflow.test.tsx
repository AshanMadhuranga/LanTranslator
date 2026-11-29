import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import App from '../App';
import { samples } from '../src/translation';
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(), setStringAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaProvider: View, SafeAreaView: View };
});
const press = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));
const settle = async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 750)); }); };
test.each(['en', 'si'] as const)('complete %s incoming flow, reverse reply, copy only translation', async source => {
  await render(<App />);
  if (source === 'si') await press('From Sinhala');
  await press('Load sample pair');
  await press('Translate message'); await settle();
  const target = source === 'en' ? 'si' : 'en';
  expect(screen.getByText(samples[0][target])).toBeTruthy();
  expect(screen.getByDisplayValue(samples[0][source])).toBeTruthy();
  await press('Translate Reply'); await settle();
  expect(screen.getByText(samples[1][source])).toBeTruthy();
  await act(async () => { await press('Copy Reply'); });
  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(samples[1][source]);
  await fireEvent.changeText(screen.getByLabelText('Your reply draft'), 'edited');
  expect(screen.getByRole('button', { name: 'Copy Reply' })).toBeDisabled();
  expect(screen.queryByText(samples[1][source])).toBeNull();
});
test('blank and unsampled input errors are visible, and retry recovers', async () => {
  await render(<App />); await press('Translate message'); await settle();
  expect(screen.getByText('Enter between 1 and 2,000 characters.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Incoming message'), 'not sampled');
  await press('Translate message'); await settle();
  expect(screen.getByText(/Demo only translates sample/)).toBeTruthy();
  await press('Load sample pair'); await press('Translate message'); await settle();
  expect(screen.getByText(samples[0].si)).toBeTruthy();
});
test('edits away and back invalidate in-flight results and copy', async () => {
  await render(<App />); await press('Load sample pair'); await press('Translate Reply');
  await fireEvent.changeText(screen.getByLabelText('Your reply draft'), 'changed');
  await fireEvent.changeText(screen.getByLabelText('Your reply draft'), samples[1].si);
  await settle();
  expect(screen.queryByText(samples[1].en)).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy Reply' })).toBeDisabled();
});
test('direction changes discard both pending responses', async () => {
  await render(<App />); await press('Load sample pair'); await press('Translate message'); await press('Translate Reply');
  await press('From Sinhala'); await settle();
  expect(screen.queryByText(samples[0].si)).toBeNull();
  expect(screen.queryByText(samples[1].en)).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy Reply' })).toBeDisabled();
});
test('Tamil Live replies reverse the pair and changing To discards a pending result', async () => {
  const previous = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = 'http://localhost:3001';
  let resolve!: (response: Response) => void;
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(() => new Promise(done => { resolve = done; }));
  try {
    await render(<App />);
    expect(screen.getByRole('button', { name: 'To Tamil' })).toBeDisabled();
    await press('Live mode');
    await press('To Tamil');
    expect(screen.getByText('Tamil → English')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your reply draft'), 'வணக்கம்');
    await press('Translate Reply');
    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toEqual({ text: 'வணக்கம்', source: 'ta', target: 'en' });
    await press('To Sinhala');
    await act(async () => { resolve({ ok: true, json: async () => ({ text: 'Old reply', mode: 'live' }) } as Response); });
    expect(screen.queryByText('Old reply')).toBeNull();
    expect(screen.getByRole('button', { name: 'Copy Reply' })).toBeDisabled();
  } finally {
    fetchMock.mockRestore();
    if (previous === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = previous;
  }
});
test('Paste reads clipboard explicitly and invalidates the previous result', async () => {
  jest.mocked(Clipboard.getStringAsync).mockResolvedValue('Pasted message');
  await render(<App />); await press('Load sample pair'); await press('Translate message'); await settle();
  await act(async () => { await press('Paste'); });
  expect(Clipboard.getStringAsync).toHaveBeenCalledTimes(1);
  expect(screen.getByDisplayValue('Pasted message')).toBeTruthy();
  expect(screen.queryByText(samples[0].si)).toBeNull();
});
test('empty clipboard shows feedback and mode changes discard pending errors', async () => {
  jest.mocked(Clipboard.getStringAsync).mockResolvedValue('');
  await render(<App />);
  await press('Paste');
  expect(screen.getByText('Clipboard is empty. Copy a message first.')).toBeTruthy();
  await press('Translate message');
  await press('Live mode');
  await settle();
  expect(screen.queryByText('Enter between 1 and 2,000 characters.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy Reply' })).toBeDisabled();
});
