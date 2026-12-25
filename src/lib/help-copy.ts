// The words on the WLYL Help screens (src/components/wlyl-help.tsx) and the small pure helpers they use.
export type HelpRole = 'student' | 'parent' | 'teacher'
export const categories = ['sign-in', 'attendance', 'fees', 'exams', 'app', 'data', 'other'] as const
export type Category = (typeof categories)[number]
export type Status = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed'

/** Guides that have every typed word somewhere; all of them while nothing is typed. */
export function matchGuides<T extends { title: string; summary: string; keywords: string }>(guides: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return guides
  const hits = guides.filter(g => { const text = `${g.title} ${g.keywords} ${g.summary}`.toLowerCase(); return words.every(w => text.includes(w)) })
  const inTitle = (g: T) => (words.every(w => g.title.toLowerCase().includes(w)) ? 0 : 1)
  return hits.sort((a, b) => inTitle(a) - inTitle(b))
}

export const HELP_EN = {
  title: 'WLYL Help', searchLabel: 'What do you need help with?', searchHint: 'Type your question', ask: 'Ask WLYL',
  myTickets: 'My tickets', myTicketsHint: 'Problems you sent to the WLYL team', guides: 'How-to guides', guidesNote: '', noGuides: 'No guide has those words. Press Ask WLYL, or raise a ticket.',
  loading: 'Loading…', retry: 'Try again', failed: 'Could not reach WLYL. Check your internet and try again.',
  guide: 'Guide', stillStuck: 'Still stuck? Raise a ticket',
  chatTitle: 'Ask WLYL', hello: 'Hello! Ask me how to do anything in WLYL. If I can’t solve it, you can raise a ticket and our team will help you.',
  thinking: 'Looking in our guides…', noAnswer: 'I don’t have an answer for that yet. Try other words, or raise a ticket and our team will help you.',
  didSolve: 'Did this solve it?', yes: 'Yes, thanks', noTicket: 'No, raise a ticket', glad: 'Glad that helped. Ask me anything else.',
  yourQuestion: 'Your question', chatNote: 'Answers come from WLYL’s own guides. AI can make mistakes. Don’t type passwords here.', send: 'Send',
  report: 'Report this answer', reportWhy: 'What is wrong with it?', reportThanks: 'Thank you. Our team will check this answer.',
  reasons: { wrong: 'It is wrong', inappropriate: 'Not suitable', harmful: 'It is harmful', other: 'Something else' },
  raise: 'Raise a ticket', noTickets: 'No tickets yet. If the guides and the chat don’t solve your problem, raise a ticket and we will help you.',
  about: 'What is it about?', oneLine: 'Problem in one line', whatHappened: 'What happened?', whatHappenedHint: 'Tell us which screen, what you did, and what you saw.',
  phone: 'Phone number to call you on (optional)', phoneHint: 'Leave it empty and we will use the contact your school has for you.',
  chatGoes: 'We will send your chat with this ticket, so you don’t have to repeat it.', noSecrets: 'Never write a password or OTP here.', sendTicket: 'Send ticket',
  pickCategory: 'Choose what it is about.', shortTitle: 'Write the problem in a few words.', shortDescription: 'Tell us a little more about what happened.',
  gotIt: 'We have your ticket', gotItHint: 'This is your ticket number. The WLYL team will reply here, and you will get a notification.', seeTicket: 'See my ticket',
  ticket: 'Ticket', you: 'You', isSolved: 'Is your problem solved?', isSolvedHint: 'If not, write below what is still wrong and we will look again. With no reply, this ticket closes after 7 days.',
  yesClose: 'Yes, close the ticket', solvedClose: 'It’s solved, close the ticket', closed: 'This ticket is closed. If you need more help, raise a new one.', addMessage: 'Add a message',
  category: { 'sign-in': 'Sign in or password', attendance: 'Attendance', fees: 'Fees and payments', exams: 'Exams and marks', app: 'Mobile app', data: 'Wrong or missing details', other: 'Something else' } as Record<Category, string>,
  status: { open: 'Received', in_progress: 'Being worked on', waiting: 'Waiting for your reply', resolved: 'Solved – please confirm', closed: 'Closed' } as Record<Status, string>,
}
export type HelpCopy = typeof HELP_EN

export const HELP_TE: HelpCopy = {
  title: 'WLYL సహాయం', searchLabel: 'మీకు ఏ సహాయం కావాలి?', searchHint: 'మీ ప్రశ్న రాయండి', ask: 'WLYL ను అడగండి',
  myTickets: 'నా టికెట్లు', myTicketsHint: 'మీరు WLYL బృందానికి పంపిన సమస్యలు', guides: 'ఎలా చేయాలో తెలుసుకోండి', guidesNote: 'ఈ వివరణలు ప్రస్తుతం ఇంగ్లీష్‌లో మాత్రమే ఉన్నాయి.', noGuides: 'ఈ పదాలతో వివరణ లేదు. WLYL ను అడగండి లేదా టికెట్ పంపండి.',
  loading: 'లోడ్ అవుతోంది…', retry: 'మళ్లీ ప్రయత్నించండి', failed: 'WLYL ను చేరుకోలేకపోయాము. ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.',
  guide: 'వివరణ', stillStuck: 'ఇంకా సమస్య ఉందా? టికెట్ పంపండి',
  chatTitle: 'WLYL ను అడగండి', hello: 'నమస్తే! WLYL లో ఏదైనా ఎలా చేయాలో నన్ను అడగండి. నేను పరిష్కరించలేకపోతే, టికెట్ పంపండి. మా బృందం సహాయం చేస్తుంది.',
  thinking: 'మా వివరణల్లో వెతుకుతున్నాము…', noAnswer: 'దీనికి నా దగ్గర ఇంకా సమాధానం లేదు. వేరే పదాలతో అడగండి లేదా టికెట్ పంపండి.',
  didSolve: 'మీ సమస్య పరిష్కారమైందా?', yes: 'అవును, ధన్యవాదాలు', noTicket: 'లేదు, టికెట్ పంపండి', glad: 'సంతోషం. ఇంకేదైనా అడగండి.',
  yourQuestion: 'మీ ప్రశ్న', chatNote: 'సమాధానాలు WLYL వివరణల నుండి వస్తాయి. AI తప్పులు చేయవచ్చు. పాస్‌వర్డ్‌లు ఇక్కడ రాయకండి.', send: 'పంపండి',
  report: 'ఈ సమాధానంపై ఫిర్యాదు చేయండి', reportWhy: 'ఇందులో తప్పేమిటి?', reportThanks: 'ధన్యవాదాలు. మా బృందం ఈ సమాధానాన్ని పరిశీలిస్తుంది.',
  reasons: { wrong: 'ఇది తప్పు', inappropriate: 'ఇది తగినది కాదు', harmful: 'ఇది హానికరం', other: 'వేరే కారణం' },
  raise: 'టికెట్ పంపండి', noTickets: 'ఇంకా టికెట్లు లేవు. మీ సమస్య పరిష్కారం కాకపోతే టికెట్ పంపండి. మేము సహాయం చేస్తాము.',
  about: 'సమస్య దేని గురించి?', oneLine: 'సమస్య ఒక్క వాక్యంలో', whatHappened: 'ఏమి జరిగింది?', whatHappenedHint: 'ఏ స్క్రీన్, మీరు ఏమి చేశారు, ఏమి కనిపించింది రాయండి.',
  phone: 'మేము కాల్ చేయాల్సిన ఫోన్ నంబర్ (ఇష్టమైతే)', phoneHint: 'ఖాళీగా ఉంచితే, పాఠశాల దగ్గర ఉన్న మీ నంబర్ వాడతాము.',
  chatGoes: 'మీ చాట్ కూడా ఈ టికెట్‌తో వెళ్తుంది. మళ్లీ రాయాల్సిన అవసరం లేదు.', noSecrets: 'పాస్‌వర్డ్ లేదా OTP ఎప్పుడూ ఇక్కడ రాయకండి.', sendTicket: 'టికెట్ పంపండి',
  pickCategory: 'సమస్య దేని గురించో ఎంచుకోండి.', shortTitle: 'సమస్యను కొన్ని పదాల్లో రాయండి.', shortDescription: 'ఏమి జరిగిందో ఇంకొంచెం వివరంగా రాయండి.',
  gotIt: 'మీ టికెట్ మాకు అందింది', gotItHint: 'ఇది మీ టికెట్ నంబర్. WLYL బృందం ఇక్కడే సమాధానం ఇస్తుంది. మీకు నోటిఫికేషన్ వస్తుంది.', seeTicket: 'నా టికెట్ చూడండి',
  ticket: 'టికెట్', you: 'మీరు', isSolved: 'మీ సమస్య పరిష్కారమైందా?', isSolvedHint: 'కాకపోతే ఇంకా ఏమి సమస్య ఉందో కింద రాయండి. మేము మళ్లీ చూస్తాము. జవాబు లేకపోతే 7 రోజుల తర్వాత టికెట్ మూసివేయబడుతుంది.',
  yesClose: 'అవును, టికెట్ మూసివేయండి', solvedClose: 'పరిష్కారమైంది, టికెట్ మూసివేయండి', closed: 'ఈ టికెట్ మూసివేయబడింది. ఇంకా సహాయం కావాలంటే కొత్త టికెట్ పంపండి.', addMessage: 'సందేశం రాయండి',
  category: { 'sign-in': 'సైన్ ఇన్ లేదా పాస్‌వర్డ్', attendance: 'హాజరు', fees: 'ఫీజులు, చెల్లింపులు', exams: 'పరీక్షలు, మార్కులు', app: 'మొబైల్ యాప్', data: 'తప్పు లేదా లేని వివరాలు', other: 'వేరే సమస్య' },
  status: { open: 'అందింది', in_progress: 'పని జరుగుతోంది', waiting: 'మీ జవాబు కోసం ఎదురుచూస్తున్నాము', resolved: 'పరిష్కారమైంది – నిర్ధారించండి', closed: 'మూసివేయబడింది' },
}
