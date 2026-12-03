'use strict';

function createTextDecoder(encoding) {
  try {
    return new TextDecoder(encoding);
  } catch (error) {
    if (error instanceof RangeError) {
      throw new Error(`Encoding not recognized: '${encoding}'`);
    }
    throw error;
  }
}

function getDecoder(encoding) {
  const decoder = createTextDecoder(encoding);
  return {
    write(chunk) {
      return decoder.decode(chunk, { stream: true });
    },
    end() {
      return decoder.decode();
    },
  };
}

function decode(buffer, encoding) {
  return createTextDecoder(encoding).decode(buffer);
}

function encodingExists(encoding) {
  try {
    createTextDecoder(encoding);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Encoding not recognized: ')) {
      return false;
    }
    throw error;
  }
}

module.exports = { decode, encodingExists, getDecoder };
