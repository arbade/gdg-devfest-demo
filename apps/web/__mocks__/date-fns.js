const format = jest.fn((date, pattern) => {
  // Simple mock that returns a formatted date string
  if (pattern.includes('EEEE, MMMM d, yyyy')) {
    return 'Wednesday, December 25, 2024 at 7:00 PM';
  }
  if (pattern.includes('MMM d, yyyy')) {
    return 'Dec 25, 2024';
  }
  if (pattern.includes('h:mm a')) {
    return '7:00 PM';
  }
  return 'Mock Date';
});

module.exports = {
  format,
  default: { format },
};
