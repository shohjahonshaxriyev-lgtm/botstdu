const { Telegraf } = require('telegraf');
const express = require('express');
const axios = require('axios');
require('dotenv').config();

const bot = new Telegraf(process.env.BOT_TOKEN);
const app = express();

const ADMIN_ID = process.env.ADMIN_ID;
const PORT = process.env.PORT || 3000;
const RENDER_EXTERNAL_URL = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;

// --- BOT MANTIG'I ---

bot.start((ctx) => {
    // Adminga start bosganda
    if (ctx.from.id.toString() === ADMIN_ID) {
        return ctx.reply("Salom Admin! Men ishlashga tayyorman. Foydalanuvchilardan xabar kutamiz...");
    }
    
    // Foydalanuvchiga
    ctx.reply("Salom! Menga o'z fikringiz, maqsadingiz yoki rasmingizni yuborishingiz mumkin. Barchasi butunlay anonim qoladi!");
});

// Admin reply qilganda (Javob yozganda)
bot.on('message', async (ctx, next) => {
    const isReply = ctx.message.reply_to_message;
    const isFromAdmin = ctx.from.id.toString() === ADMIN_ID;

    if (isFromAdmin && isReply) {
        // Original xabardan User ID ni qidiramiz
        const originalText = ctx.message.reply_to_message.text || ctx.message.reply_to_message.caption || "";
        const match = originalText.match(/#id(\d+)/);

        if (match && match[1]) {
            const userId = match[1];
            try {
                // Adminning javobini foydalanuvchiga yuborish
                await ctx.telegram.copyMessage(userId, ctx.chat.id, ctx.message.message_id);
                return ctx.reply("✅ Javobingiz foydalanuvchiga yuborildi!");
            } catch (err) {
                console.error(err);
                return ctx.reply("❌ Xatolik yuz berdi. Foydalanuvchi botni bloklagan bo'lishi mumkin.");
            }
        } else {
            return ctx.reply("⚠️ Bu xabarning egasini aniqlab bo'lmadi. (Xabarda #id mavjud emas)");
        }
    }
    return next();
});

// Foydalanuvchidan kelgan xabarlarni adminga yuborish
bot.on('message', async (ctx) => {
    if (ctx.from.id.toString() === ADMIN_ID) return; // Admin o'zi yozsa e'tibor bermaymiz

    const userId = ctx.from.id;
    const firstName = ctx.from.first_name || 'Ismsiz';
    const lastName = ctx.from.last_name ? ` ${ctx.from.last_name}` : '';
    const username = ctx.from.username ? ` (@${ctx.from.username})` : '';
    
    const senderInfo = `👤 Yuboruvchi: ${firstName}${lastName}${username}`;
    const identifier = `\n\n${senderInfo}\n#id${userId}`;

    try {
        if (ctx.message.text) {
            await ctx.telegram.sendMessage(ADMIN_ID, `Yangi anonim xabar:\n\n${ctx.message.text}${identifier}`);
        } 
        else if (ctx.message.photo) {
            const photoId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
            const caption = ctx.message.caption ? `${ctx.message.caption}${identifier}` : `Yangi anonim rasm${identifier}`;
            await ctx.telegram.sendPhoto(ADMIN_ID, photoId, { caption: caption });
        }
        else if (ctx.message.video) {
            const videoId = ctx.message.video.file_id;
            const caption = ctx.message.caption ? `${ctx.message.caption}${identifier}` : `Yangi anonim video${identifier}`;
            await ctx.telegram.sendVideo(ADMIN_ID, videoId, { caption: caption });
        }
        else if (ctx.message.voice) {
            const voiceId = ctx.message.voice.file_id;
            const caption = ctx.message.caption ? `${ctx.message.caption}${identifier}` : `Yangi anonim ovozli xabar${identifier}`;
            await ctx.telegram.sendVoice(ADMIN_ID, voiceId, { caption: caption });
        }
        else {
            await ctx.reply("Kechirasiz, men hozircha faqat matn, rasm, video va ovozli xabarlarni qabul qila olaman.");
            return;
        }

        ctx.reply("Xabaringiz adminga yuborildi. Javob kuting!");
    } catch (error) {
        console.error(error);
        ctx.reply("Kechirasiz, xatolik yuz berdi. Iltimos keyinroq urinib ko'ring.");
    }
});

bot.launch().then(() => {
    console.log("Telegram bot ishga tushdi!");
});

// --- RENDER KEEP-ALIVE SERVER ---

app.get('/', (req, res) => {
    res.send('Telegram Anonim Bot ishlamoqda!');
});

app.get('/ping', (req, res) => {
    res.send('pong');
});

app.listen(PORT, () => {
    console.log(`Web server ${PORT}-portda ishga tushdi!`);
});

// Har 10 daqiqada o'zini o'zi ping qilish (Render uxlamasligi uchun)
setInterval(() => {
    if (RENDER_EXTERNAL_URL) {
        axios.get(`${RENDER_EXTERNAL_URL}/ping`)
            .then(() => console.log('Keep-alive ping muvaffaqiyatli!'))
            .catch(err => console.error('Keep-alive ping xatosi:', err.message));
    }
}, 10 * 60 * 1000);

// Graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
