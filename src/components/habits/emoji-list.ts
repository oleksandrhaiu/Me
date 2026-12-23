/** Смайлики на выбор, по темам. Любой другой вписывают сами. Названия тем — в emoji-picker.tsx. */
export const EMOJI_GROUPS: { key: string; items: string[] }[] = [
  {
    key: "health",
    items: "💧 💊 🦷 🪥 🚿 🛁 🧴 🧼 😴 🛏️ 🌙 ☀️ ⏰ 🩺 🧠 🫀 👀 ❤️ 🌡️ 🧘 🧘‍♀️ 🧘‍♂️ 🫁 🧖".split(" "),
  },
  {
    key: "sport",
    items: "🏃 🏃‍♀️ 🚶 🏋️ 🏋️‍♀️ 💪 🤸 🚴 🏊 ⚽ 🏀 🏐 🎾 🏓 🥊 🥋 ⛸️ ⛷️ 🏂 🧗 🛹 🏆 🥇 🔥".split(" "),
  },
  {
    key: "food",
    items: "🍎 🍌 🥑 🥦 🥕 🥗 🍳 🥚 🥛 🍵 ☕ 🧃 🍞 🥩 🐟 🍲 🍚 🍫 🍬 🍩 🍔 🍕 🍺 🚭".split(" "),
  },
  {
    key: "work",
    items: "📚 📖 📝 ✍️ ✏️ 🎓 🧮 🔬 🌍 🗣️ 💻 ⌨️ 📱 📵 📧 📞 📅 📈 💼 💡 🎯 ⏳ ✅ 🚀".split(" "),
  },
  {
    key: "home",
    items: "🏠 🧹 🧺 🧽 🗑️ 🍽️ 🛒 💰 💳 🐷 🔧 🔑 🚗 🚌 ✈️ 🪴 🌱 🌷 🌳 🐶 🐱 🐾 🐠 📦".split(" "),
  },
  {
    key: "hobby",
    items: "🎨 🎸 🎹 🎧 🎤 🎵 🎬 📷 🎮 ♟️ 🧩 🧶 🪡 🎲 🎣 🏕️ 🎁 🎉 💃 🙏 📿 🤝 👨‍👩‍👧 💌".split(" "),
  },
  {
    key: "mood",
    items: "😀 😊 😌 😎 🤩 🥳 😇 🤔 😤 😢 😡 🤗 🙌 👍 👏 ✨ ⭐ 🌈 💎 ⚡ 🍀 🦄 🐺 🚫".split(" "),
  },
];
