import express from 'express';
import { GoogleGenAI } from '@google/genai';
import QuickChart from 'quickchart-js';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const app = express();

app.use(express.json());

app.post('/api', async (req, res) => {
  const { version, session, request } = req.body || {};

  if (request?.original_utterance === 'ping') {
    return res.json({
      version,
      session,
      response: { text: 'pong', end_session: false }
    });
  }

  const userText = request?.command || request?.original_utterance || '';

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userText,
    });

    res.json({
      version,
      session,
      response: {
        text: response.text,
        end_session: false
      }
    });
  } catch (error) {
    console.error('Error calling Gemini:', error);
    res.json({
      version,
      session,
      response: {
        text: 'Извините, произошла ошибка при обработке запроса.',
        end_session: false
      }
    });
  }
});

// На случай если в Яндекс Диалогах указан URL без /api
app.post('/', async (req, res) => {
  res.redirect(307, '/api');
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
