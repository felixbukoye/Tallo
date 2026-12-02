/* Fictional billers and storage for the bill-payment demo. No provider API is connected. */
(() => {
  'use strict';

  const DRAFT_KEY = 'tallo.bills.demoDraft';
  const RESULT_KEY = 'tallo.bills.demoResult';

  const CATEGORIES = [
    { id: 'electricity', name: 'Electricity', icon: 'i-zap', description: 'Power and meter payments' },
    { id: 'internet', name: 'Internet', icon: 'i-globe', description: 'Home broadband' },
    { id: 'cable', name: 'Cable TV', icon: 'i-tv', description: 'TV subscriptions' },
    { id: 'other', name: 'Other supported bills', icon: 'i-receipt', description: 'Water and school fees' },
  ];

  const BILLERS = [
    {
      id: 'metro-power', category: 'electricity', name: 'Metro Power', service: 'Electricity',
      accountLabel: 'Meter number', demoReference: 'DEMO-MTR-4821',
      lastActivity: { date: 'Nov 26', amount: 62.40 },
    },
    {
      id: 'connectnet-fibre', category: 'internet', name: 'ConnectNet Fibre', service: 'Internet',
      accountLabel: 'Subscriber ID', demoReference: 'DEMO-NET-6038',
    },
    {
      id: 'viewplus-cable', category: 'cable', name: 'ViewPlus Cable', service: 'Cable TV',
      accountLabel: 'Smartcard number', demoReference: 'DEMO-TV-4106',
    },
    {
      id: 'city-water', category: 'other', name: 'City Water', service: 'Water',
      accountLabel: 'Customer number', demoReference: 'DEMO-WTR-2974',
    },
    {
      id: 'brightsteps-school', category: 'other', name: 'BrightSteps School', service: 'School fees',
      accountLabel: 'Student reference', demoReference: 'DEMO-SCH-5128',
    },
  ];

  const RECENT_BILLER_IDS = ['metro-power', 'connectnet-fibre', 'viewplus-cable', 'city-water'];

  function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key)) || null; } catch (error) { return null; }
  }
  function write(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); return true; } catch (error) { return false; }
  }
  function remove(key) {
    try { sessionStorage.removeItem(key); } catch (error) { /* Storage can be unavailable in a restricted browser. */ }
  }

  const categoryById = (id) => CATEGORIES.find((item) => item.id === id) || null;
  const billerById = (id) => BILLERS.find((item) => item.id === id) || null;
  const billersFor = (category) => BILLERS.filter((item) => item.category === category);
  const recentBillers = () => RECENT_BILLER_IDS.map(billerById).filter(Boolean);
  const getDraft = () => read(DRAFT_KEY);
  const saveDraft = (draft) => write(DRAFT_KEY, draft);
  const getResult = () => read(RESULT_KEY);
  const saveResult = (result) => write(RESULT_KEY, result);
  const clearDraft = () => remove(DRAFT_KEY);
  const clearResult = () => remove(RESULT_KEY);
  const clearFlow = () => { clearDraft(); clearResult(); };

  function maskReference(value) {
    const text = String(value || '');
    const tail = text.replace(/[^a-z0-9]/gi, '').slice(-4);
    return tail ? `•••• ${tail}` : 'Not provided';
  }

  window.TalloBills = {
    CATEGORIES,
    BILLERS,
    categoryById,
    billerById,
    billersFor,
    recentBillers,
    getDraft,
    saveDraft,
    getResult,
    saveResult,
    clearDraft,
    clearResult,
    clearFlow,
    maskReference,
  };
})();
