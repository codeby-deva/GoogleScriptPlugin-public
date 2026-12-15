const LABEL_NAME = 'Cursor/Review';
const QUERY = 'is:unread newer_than:7d -label:Cursor-Review';

function labelInbox() {
  const label = GmailApp.getUserLabelByName(LABEL_NAME) || GmailApp.createLabel(LABEL_NAME);
  const threads = GmailApp.search(QUERY, 0, 100);
  if (threads.length === 0) return 'Finished. Labeled 0 threads.';
  label.addToThreads(threads);
  return 'Labeled ' + threads.length + ' threads. Run again to check for more.';
}

function countUnlabeled() {
  return GmailApp.search(QUERY, 0, 500).length;
}
