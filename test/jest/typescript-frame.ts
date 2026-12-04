type Message = {
  text: string;
};

const message: Message = { text: 'TypeScript stack frame' };
module.exports = new Error(message.text);
