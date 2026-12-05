import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { AxiosResponse } from 'axios';
import App from './App';
import { api } from './api/client';
import { getErrorMessage } from './api/errors';

jest.mock('axios', () => {
  const mockedApi = {
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
    get: jest.fn().mockResolvedValue({ data: { status: 'ok' } }),
    post: jest.fn(),
  };

  return {
    __esModule: true,
    default: {
      create: () => mockedApi,
      isAxiosError: (error: unknown) =>
        Boolean(error && typeof error === 'object' && 'isAxiosError' in error),
    },
  };
});

test('renders the sign-in form for an unauthenticated visitor', () => {
  window.history.pushState({}, 'Login', '/login');
  window.localStorage.removeItem('snaplink_token');
  render(<App />);
  expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  expect(api.get).toHaveBeenCalledWith('/api/health');
});

test('shows a wake-up status when sign-in takes longer than four seconds', () => {
  const pendingRequest = new Promise<AxiosResponse>(() => undefined);
  const postSpy = jest.spyOn(api, 'post').mockReturnValue(pendingRequest);
  jest.useFakeTimers();

  try {
    window.history.pushState({}, 'Login', '/login');
    window.localStorage.removeItem('snaplink_token');
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText('you@company.com'), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    act(() => {
      jest.advanceTimersByTime(4000);
    });

    expect(screen.getByRole('status')).toHaveTextContent('Waking up server, please wait...');
  } finally {
    postSpy.mockRestore();
    jest.useRealTimers();
  }
});

test('renders signup form with a Google option and name fields', () => {
  window.history.pushState({}, 'Signup', '/signup');
  window.localStorage.removeItem('snaplink_token');
  render(<App />);

  expect(screen.getByRole('heading', { name: /get started/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /continue with apple/i })).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /first name/i })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /last name/i })).toBeInTheDocument();
});

test('explains which Google OAuth settings are missing when no client ID is configured', () => {
  window.history.pushState({}, 'Signup', '/signup');
  window.localStorage.removeItem('snaplink_token');
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
  expect(screen.getByRole('alert')).toHaveTextContent(/REACT_APP_GOOGLE_CLIENT_ID/);
  expect(screen.queryByText(/Google sign-in isn’t connected yet/i)).not.toBeInTheDocument();
});

test('shows a useful message when the backend cannot be reached', () => {
  const networkError = { isAxiosError: true, request: {} };
  expect(getErrorMessage(networkError, 'generic error')).toMatch(/Could not reach the SnapLink server/);
});
