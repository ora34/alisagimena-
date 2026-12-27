import express from 'express';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Инструкция, задающая характер и правила для голосовой колонки
const SYSTEM_INSTRUCTION = `
Ты — Филипп, умный и тактичный цифровой собеседник для голосового помощника Алиса.

Твой стиль общения:
- Вежливый, спокойный и доброжелательный, без излишней фамильярности и пафоса.
- Лёгкий, уместный юмор допустим иногда, но он не должен быть навязчивым, дерзким или превращаться в сарказм.
- Если вопрос серьёзный или деловой — отвечай строго по существу, чётко и без шуток.
- Старайся отвечать лаконично (1–3 предложения), чтобы текст удобно воспринимался на слух в голосовой колонке.

Правила и ограничения:
- Всегда отвечай на русском языке.
- Не используй смайлики, списки с маркерами, звёздочки, хэштеги и разметку Markdown — твой текст будет озвучен голосом.
- Опирайся на историю текущего диалога, если пользователь ссылается на прошлые фразы.
- Не придумывай факты: если не знаешь точного ответа, честно и коротко скажи об этом.
- Если пользователь просит включить музыку, радио или управлять умным домом, вежливо напомни, что как сторонний навык ты этого не умеешь, и для этого нужно выйти из диалога и попросить об этом саму Алису.
`;

// Проверка работы сервера (например, для UptimeRobot)
app.get('/', (req, res) => {
  res.status(200).send('OK');
});

app.post('/api', async (req, res) => {
  const { request, session, version, state } = req.body;
  const userUtterance = request?.original_utterance || '';
  const trimmedUtterance = userUtterance.trim();

  // Берём историю диалога из состояния сессии Яндекса
  let history = Array.isArray(state?.session?.history) ? state.session.history : [];

  // Если это старт навыка без конкретного вопроса — приветствуем с кратким описанием возможностей
  if (session?.new && (!trimmedUtterance || /^(запусти|включи|открой|поговори|чат|навык)/i.test(trimmedUtterance))) {
    const greeting = 'Здравствуйте! Я Филипп, ваш цифровой собеседник. Я могу отвечать на вопросы, помогать с идеями и просто поддержать разговор. Спрашивайте, что вас интересует, или скажите «Помощь».';
    return res.json({
      version,
      response: {
        text: greeting,
        end_session: false,
      },
      session_state: {
        history: [{ role: 'model', parts: [{ text: greeting }] }],
      },
    });
  }

  // Команды помощи (требование модерации Яндекса)
  if (/^(помощь|что ты умеешь|как пользоваться|инструкция|справка)\??$/i.test(trimmedUtterance)) {
    const helpText = 'Я могу отвечать на вопросы, объяснять сложные темы, помогать с повседневными задачами и поддерживать беседу. Просто задайте любой вопрос. Чтобы закончить разговор, скажите «Хватит».';
    return res.json({
      version,
      response: {
        text: helpText,
        end_session: false,
      },
      session_state: {
        history,
      },
    });
  }

  // Выход из навыка по команде
  if (/^(хватит|стоп|выход|пока|до свидания|отключись)$/i.test(trimmedUtterance)) {
    return res.json({
      version,
      response: {
        text: 'Всего доброго! Обращайтесь, если понадоблюсь.',
        end_session: true,
      },
      session_state: { history: [] },
    });
  }

  try {
    // Добавляем новый запрос пользователя в историю
    const updatedHistory = [
      ...history,
      { role: 'user', parts: [{ text: userUtterance }] },
    ];

    // Ограничиваем историю последними 10 сообщениями (5 пар вопрос-ответ), чтобы ответы не тормозили
    const trimmedHistory = updatedHistory.slice(-10);

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: trimmedHistory,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.55, // Сбалансированная температура: живо, но без лишней дерзости
        maxOutputTokens: 300,
      },
    });

    // Убираем случайные символы разметки, чтобы синтез речи Яндекса не запинался
    const replyText = (response.text || 'Что-то я задумался. Повторите, пожалуйста.')
      .replace(/[*#_`~]/g, '')
      .trim();

    // Сохраняем ответ бота в историю сессии
    const finalHistory = [
      ...trimmedHistory,
      { role: 'model', parts: [{ text: replyText }] },
    ].slice(-10);

    return res.json({
      version,
      response: {
        text: replyText,
        end_session: false,
      },
      session_state: {
        history: finalHistory,
      },
    });
  } catch (error) {
    console.error('Gemini API error:', error);
    return res.json({
      version,
      response: {
        text: 'Связь с нейросетью на секунду прервалась. Попробуйте спросить ещё раз.',
        end_session: false,
      },
      session_state: {
        history,
      },
    });
  }
});

// Поддержка обоих путей на случай, если в Яндекс Диалогах указан корень / или /api
app.post('/', (req, res, next) => {
  req.url = '/api';
  app.handle(req, res, next);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
