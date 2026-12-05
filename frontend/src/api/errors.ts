import axios from 'axios';

export function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const responseData: unknown = error.response?.data;
    if (
      responseData &&
      typeof responseData === 'object' &&
      'message' in responseData &&
      typeof responseData.message === 'string'
    ) {
      return responseData.message;
    }

    if (!error.response && error.request) {
      return 'Could not reach the SnapLink server. Check that the backend is running, REACT_APP_API_URL is correct, and the backend allows this site in CORS.';
    }

    if (error.response?.status === 404) {
      return 'The requested API route was not found. Check that the frontend is connected to the correct backend.';
    }
  }

  return fallback;
}
