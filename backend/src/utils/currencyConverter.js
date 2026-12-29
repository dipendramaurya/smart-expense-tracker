// Using Frankfurter API (100% Free, No API Key required)
export const convertCurrency = async (amount, fromCurrency, toCurrency) => {
  if (fromCurrency === toCurrency) {
    return amount;
  }

  try {
    const response = await fetch(
      `https://api.frankfurter.app/latest?amount=${amount}&from=${fromCurrency}&to=${toCurrency}`
    );
    
    const data = await response.json();

    if (!response.ok || !data.rates || !data.rates[toCurrency]) {
      throw new Error('Currency conversion failed');
    }

    return data.rates[toCurrency];
  } catch (error) {
    console.error('Error in currency conversion:', error.message);
    throw new Error('Could not convert currency at the moment.');
  }
};