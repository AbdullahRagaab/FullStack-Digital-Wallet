import api from './api';

export const getTransactions = (params) => api.get('/wallet/transactions', { params });
export const getStats = (days = 14) => api.get('/wallet/stats', { params: { days } });

// The CSV is fetched through axios (so the login cookie is sent) and saved as a file.
export const downloadTransactionsCsv = async (params) => {
  const { page, limit, ...filters } = params;
  const { data } = await api.get('/wallet/transactions/export', { params: filters, responseType: 'blob' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'transactions.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
