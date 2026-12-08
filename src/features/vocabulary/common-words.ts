/**
 * Editorial familiarity list for Campaign boards.
 *
 * Words in this set are suitable as required answers when they can be made
 * from the chapter wheel. Other valid dictionary words remain optional
 * bonuses. Keep this list deliberately conservative: obscure or specialist
 * entries belong in the bonus pool unless a level is explicitly designed
 * around them.
 */
export const commonWords: ReadonlySet<string> = new Set([
  // Three-letter everyday words and familiar anagram families.
  "ACE", "ACT", "ADD", "ADS", "AGE", "AIR", "ANT", "APE", "APT", "ARC", "ARE", "ARM", "ART", "ATE",
  "BAD", "BAG", "BAR", "BAT", "BED", "BEE", "BOX", "BUY", "CAB", "CAN", "CAP", "CAR", "CAT",
  "DAD", "DAM", "DEN", "DEW", "DOG", "DUE", "EAR", "EAT", "EEL", "END", "ERA", "GAS", "GOD",
  "HOW", "ITS", "LAP", "LEE", "LOW", "MAD", "MAR", "MID", "NAP", "NET", "NIP", "NOD", "NOT",
  "NOW", "OAR", "ORE", "OPT", "OWL", "OWN", "PAL", "PAN", "PAR", "PAT", "PAY", "PEA", "PEN",
  "PER", "PET", "PIN", "PIT", "POT", "RAM", "RAN", "RAP", "RAT", "RAW", "RED", "REP", "ROE",
  "RUN", "SAD", "SAW", "SEA", "SET", "SIN", "SIT", "SON", "SUN", "TAB", "TAG", "TAN", "TAP",
  "TAR", "TEA", "TEN", "THE", "TIP", "TON", "TOP", "USE", "WAR", "WAS", "WAY", "WED", "WHO",
  "WIN", "WON", "YAP", "YES",

  // Four-letter familiar words.
  "ABLE", "ACRE", "ALSO", "AREA", "BABY", "BACK", "BALL", "BANK", "BASE", "BEAR", "BEAT", "BELL",
  "BEST", "BIRD", "BLUE", "BOAT", "BODY", "BOOK", "BOTH", "CARE", "CASH", "CITY", "CLAY", "CLUB",
  "COAT", "CODE", "COLD", "COME", "COST", "DARK", "DATE", "DEAL", "DEAR", "DEEP", "DOOR", "DOWN",
  "DRAW", "DREAM", "EACH", "EARN", "EAST", "EASY", "EDIT", "FACE", "FACT", "FAIR", "FARM", "FAST",
  "FEAR", "FEED", "FEEL", "FILE", "FILL", "FIND", "FIRE", "FISH", "FIVE", "FOOD", "FOOT", "FORM",
  "FREE", "FROM", "GAME", "GATE", "GIFT", "GIRL", "GIVE", "GOAL", "GOLD", "GOOD", "GROW", "HAIR",
  "HALF", "HAND", "HARD", "HARM", "HAVE", "HEAD", "HEAL", "HEAR", "HEAT", "HELP", "HERE", "HERO",
  "HIGH", "HILL", "HOME", "HOPE", "HOUR", "IDEA", "ITEM", "JOIN", "JUMP", "KEEP", "KIND", "KING",
  "KNEE", "KNOW", "LAND", "LAST", "LATE", "LEAD", "LEAF", "LEFT", "LESS", "LIFE", "LIFT", "LIKE",
  "LINE", "LIST", "LIVE", "LONG", "LOOK", "LOVE", "LUCK", "MADE", "MAIL", "MAIN", "MAKE", "MARK",
  "MEAL", "MEAN", "MEAT", "MEET", "MIND", "MINT", "MODE", "MORE", "MOST", "MOVE", "NAME", "NEAR",
  "NECK", "NEED", "NEWS", "NEXT", "NICE", "NOTE", "ONCE", "ONLY", "OPEN", "OVER", "PAGE", "PAIN",
  "PAIR", "PARK", "PART", "PAST", "PATH", "PEAK", "PICK", "PICT", "PLAN", "PLAY", "PLOT", "PLUS",
  "POEM", "POOL", "POOR", "PORT", "POST", "PULL", "PURE", "PUSH", "RACE", "RAIN", "RATE", "READ",
  "REAL", "REST", "RICE", "RICH", "RIDE", "RING", "RISE", "ROAD", "ROCK", "ROLE", "ROOM", "ROOT",
  "RULE", "SAFE", "SAME", "SAND", "SAVE", "SEAT", "SEED", "SEEM", "SELL", "SEND", "SHIP", "SHOP",
  "SHOW", "SIDE", "SIGN", "SING", "SITE", "SIZE", "SKIN", "SLOW", "SNOW", "SOFT", "SOLD", "SOME",
  "SONG", "SOON", "SORT", "SPOT", "STAR", "STAY", "STEP", "STOP", "SUCH", "SURE", "TAKE", "TALE",
  "TALK", "TALL", "TEAM", "TELL", "TEST", "THAN", "THAT", "THEM", "THEN", "THIN", "THIS", "TIME",
  "TONE", "TOOL", "TOUR", "TREE", "TRUE", "TURN", "TYPE", "UNIT", "USED", "USER", "VARY", "VERY",
  "VIEW", "VOTE", "WAIT", "WAKE", "WALK", "WALL", "WANT", "WARM", "WASH", "WAVE", "WEAR", "WEEK",
  "WELL", "WENT", "WEST", "WHAT", "WHEN", "WIDE", "WIFE", "WILD", "WILL", "WIND", "WINE", "WING",
  "WISE", "WITH", "WOOD", "WORD", "WORK", "YEAR", "YOUR",

  // Five-letter familiar words.
  "ABOUT", "ABOVE", "AFTER", "AGAIN", "ALERT", "ALTER", "APPLE", "BEACH", "BEGAN", "BEGIN", "BLACK",
  "BRAIN", "BREAD", "BREAK", "BRING", "BROWN", "BUILD", "BUYER", "CARRY", "CLEAN", "CLEAR", "CLOSE",
  "CLOUD", "COUNT", "COURT", "COVER", "CROSS", "DAILY", "DANCE", "DOUBT", "DREAM", "DRINK", "EARTH",
  "EMPTY", "ENJOY", "ENTER", "EVERY", "FAITH", "FIELD", "FIGHT", "FINAL", "FIRST", "FLOOR", "FOCUS",
  "FORCE", "FOUND", "FRUIT", "FUNNY", "GIANT", "GIVEN", "GLASS", "GREAT", "GREEN", "GROUP", "GUARD",
  "HAPPY", "HEART", "HEAVY", "HELLO", "HORSE", "HOTEL", "HOUSE", "HUMAN", "IMAGE", "ISSUE", "JUICE",
  "KNOWN", "LABEL", "LARGE", "LATER", "LEARN", "LEAST", "LEAVE", "LIGHT", "LIMIT", "LOCAL", "LOOSE",
  "LUCKY", "LUNCH", "MAJOR", "MARCH", "MATCH", "MAYBE", "METAL", "MIGHT", "MONEY", "MONTH", "MOUTH",
  "MUSIC", "NEVER", "NIGHT", "NORTH", "NOTES", "OCEAN", "OFFER", "ORDER", "OTHER", "PAINT", "PAPER",
  "PARTY", "PEACE", "PHONE", "PIECE", "PLACE", "PLAIN", "PLANE", "PLANT", "POINT", "POWER", "PRICE",
  "PRINT", "PROOF", "QUICK", "QUIET", "RADIO", "RAISE", "REACH", "READY", "RIGHT", "RIVER", "ROUND",
  "SCALE", "SCORE", "SENSE", "SERVE", "SHARE", "SHEEP", "SHEET", "SHIFT", "SHINE", "SHIRT", "SHOCK",
  "SHORT", "SIGHT", "SINCE", "SKILL", "SLEEP", "SMALL", "SMART", "SMILE", "SOLID", "SOUND", "SOUTH",
  "SPACE", "SPEAK", "SPEED", "SPEND", "STAGE", "START", "STATE", "STEAM", "STEEL", "STONE", "STORE",
  "STORY", "STUDY", "SUGAR", "TABLE", "TAKEN", "TEACH", "THANK", "THEIR", "THERE", "THESE", "THING",
  "THINK", "THREE", "THROW", "TODAY", "TOUCH", "TOWER", "TRACE", "TRACK", "TRADE", "TRAIN", "TREAT",
  "TRUST", "TRUTH", "UNDER", "UNION", "UNTIL", "VALUE", "VIDEO", "VISIT", "VOICE", "WASTE", "WATCH",
  "WATER", "WHERE", "WHILE", "WHITE", "WHOLE", "WOMAN", "WORLD", "WRITE", "YOUNG",

  // Six-letter familiar words suitable for the final chapter.
  "ABSENT", "ANSWER", "BANANA", "BOTTLE", "BRIGHT", "BUDGET", "CAMERA", "CANDLE", "DOCTOR", "FAMILY",
  "FOREST", "FRIEND", "GARDEN", "LITTLE", "MARKET", "MOTHER", "MUSCLE", "NATURE", "NUMBER", "ORANGE",
  "PEOPLE", "PENCIL", "PLANET", "POCKET", "PROFIT", "PURPLE", "READER", "RIVER", "SCHOOL", "SILVER",
  "SIMPLE", "STREAM", "SUMMER", "SUPPLY", "TRAVEL", "WINDOW", "WINTER", "YELLOW",
]);

export function isCommonWord(value: string): boolean {
  return commonWords.has(value.toUpperCase());
}
