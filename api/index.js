import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json());

// Инициализация клиента (ключ автоматически берется из переменной окружения GEMINI_API_KEY)
const ai = new GoogleGenAI();

app.post('/', async (req, res) => {
  try {
    const { request, session, version } = req.body;
    const userMessage = request?.original_utterance || '';

    // Приветствие при первом запуске навыка (пустой запрос)
    if (!userMessage.trim()) {
      return res.json({
        version: version || '1.0',
        session,
        response: {
          text: 'Привет! Я подключена к Gemini. О чём хочешь поговорить?',
          end_session: false,
        },
      });
    }

    // Запрос к актуальной модели Gemini
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userMessage,
      config: {
        systemInstruction:
          'Отвечай кратко, по делу и на русском языке, так как ответ будет озвучен голосовым помощником Алисой. Избегай сложного форматирования, списков со звёздочками и длинных текстов (оптимально до 300-400 символов).',
      },
    });

    const replyText =
      response.text || 'Не удалось получить ответ от нейросети. Попробуй спросить иначе.';

    // Яндекс Диалоги ограничивают длину текста ответа (максимум 1024 символа)
    const safeText = replyText.slice(0, 1000);

    return res.json({
      version: version || '1.0',
      session,
      response: {
        text: safeText,
        end_session: false,
      },
    });
  } catch (error) {
    console.error('Ошибка при обращении к Gemini API:', error);

    return res.json({
      version: req.body?.version || '1.0',
      session: req.body?.session,
      response: {
        text: 'Произошла внутренняя ошибка сервера. Проверьте настройки API-ключа или модели.',
        end_session: false,
      },
    });
  }
});

// Проверка работоспособности сервера при открытии ссылки в браузере
app.get('/', (req, res) => {
  res.send('Сервер навыка Алисы работает!');
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
