/* Popular Nigerian billers (brand logos where a real company mark exists) for
   the bill-payment demo. No provider API is connected. */
(() => {
  'use strict';

  const DRAFT_KEY = 'tallo.bills.demoDraft';
  const RESULT_KEY = 'tallo.bills.demoResult';

  const CATEGORIES = [
    { id: 'electricity', name: 'Electricity', icon: 'i-zap', logo: '/icons/logos/ikedc.png', description: 'Power and meter payments' },
    { id: 'internet', name: 'Internet', icon: 'i-globe', logo: '/icons/logos/spectranet.png', description: 'Home broadband' },
    { id: 'cable', name: 'Cable TV', icon: 'i-tv', logo: '/icons/logos/dstv.png', description: 'DStv, GOtv and more' },
    { id: 'education', name: 'Education', icon: 'i-graduation-cap', logo: '/icons/logos/jamb.png', description: 'Exam and school fees' },
  ];

  const BILLERS = [
    {
      id: 'ikedc', category: 'electricity', name: 'IKEDC', service: 'Electricity', logo: '/icons/logos/ikedc.png', txnCategory: 'Utilities', txnIcon: 'i-zap',
      accountLabel: 'Meter number', exampleReference: 'IKD-4821',
      lastActivity: { date: 'Nov 26', amount: 62.40 },
    },
    {
      id: 'spectranet', category: 'internet', name: 'Spectranet', service: 'Internet', logo: '/icons/logos/spectranet.png', txnCategory: 'Utilities', txnIcon: 'i-globe',
      accountLabel: 'Account number', exampleReference: 'SPC-6038',
    },
    {
      id: 'dstv', category: 'cable', name: 'DStv', service: 'Cable TV', logo: '/icons/logos/dstv.png', txnCategory: 'Entertainment', txnIcon: 'i-tv',
      accountLabel: 'Smartcard number', exampleReference: 'DST-4106',
    },
    {
      id: 'gotv', category: 'cable', name: 'GOtv', service: 'Cable TV', logo: '/icons/logos/gotv.png', txnCategory: 'Entertainment', txnIcon: 'i-tv',
      accountLabel: 'IUC number', exampleReference: 'GOT-5128',
    },
    {
      id: 'jamb', category: 'education', name: 'JAMB', service: 'Exam fees', logo: '/icons/logos/jamb.png', txnCategory: 'Education', txnIcon: 'i-graduation-cap',
      accountLabel: 'Profile number', exampleReference: 'JMB-2974',
    },
  ];

  const RECENT_BILLER_IDS = ['ikedc', 'dstv', 'gotv', 'spectranet'];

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
