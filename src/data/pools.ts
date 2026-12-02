// 原創姓名與背景素材池。姓名由隨機組合生成，不指涉任何真實人物。

export const SURNAMES = ['林', '陳', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊', '許', '鄭', '謝', '郭', '洪', '曾', '邱', '廖', '賴', '周', '徐', '蘇', '葉', '莊', '呂', '江', '何', '蕭', '羅', '高', '潘', '簡', '朱', '鍾', '游', '彭', '詹', '施', '沈', '余', '盧', '梁', '趙', '顏', '柯', '翁', '魏', '孫', '戴', '范', '方', '宋', '鄧', '杜', '傅', '侯', '曹', '温', '薛', '丁'];

export const GIVEN_A = ['思', '以', '書', '子', '語', '品', '若', '承', '亦', '允', '冠', '柏', '宥', '彥', '詠', '芷', '沛', '昀', '晏', '靖', '宇', '安', '凱', '家', '佳', '博', '心', '舒', '澄', '映', '霽', '逸', '牧', '湘', '采', '禹', '恩', '維', '育', '致'];
export const GIVEN_B = ['恩', '寧', '瑜', '晴', '辰', '翔', '安', '妤', '哲', '庭', '嘉', '涵', '軒', '霖', '萱', '倫', '璇', '宏', '帆', '晨', '儀', '均', '川', '然', '楷', '希', '森', '甯', '岑', '洋', '彤', '恆', '青', '樂', '樵', '珊', '凡', '昕', '禾', '舟'];

export const CITIES_TW = ['台北', '新北', '台中', '台南', '高雄', '新竹', '桃園', '花蓮', '宜蘭', '嘉義'];
export const ABROAD_CITIES = ['東京', '香港', '吉隆坡', '新加坡', '首爾', '墨爾本', '溫哥華', '柏林', '倫敦', '上海'];

export const OCCUPATIONS: { name: string; tier: [number, number]; edu: string[] }[] = [
  { name: '軟體工程師', tier: [3, 5], edu: ['bachelor', 'master'] },
  { name: '國小老師', tier: [3, 3], edu: ['bachelor', 'master'] },
  { name: '護理師', tier: [3, 4], edu: ['bachelor', 'vocational'] },
  { name: '咖啡店店長', tier: [2, 3], edu: ['highschool', 'vocational', 'bachelor'] },
  { name: '平面設計師', tier: [2, 3], edu: ['bachelor', 'vocational'] },
  { name: '業務專員', tier: [2, 4], edu: ['highschool', 'bachelor'] },
  { name: '公務員', tier: [3, 3], edu: ['bachelor', 'master'] },
  { name: '研究助理', tier: [2, 3], edu: ['master', 'doctorate'] },
  { name: '餐廳廚師', tier: [2, 3], edu: ['highschool', 'vocational'] },
  { name: '自由接案翻譯', tier: [1, 3], edu: ['bachelor', 'master'] },
  { name: '物流司機', tier: [2, 3], edu: ['highschool', 'vocational'] },
  { name: '會計師', tier: [3, 5], edu: ['bachelor', 'master'] },
  { name: '影像剪輯師', tier: [2, 3], edu: ['vocational', 'bachelor'] },
  { name: '物理治療師', tier: [3, 4], edu: ['bachelor', 'master'] },
  { name: '家族工廠接班人', tier: [3, 5], edu: ['highschool', 'bachelor', 'master'] },
  { name: '補習班講師', tier: [2, 4], edu: ['bachelor', 'master'] },
  { name: '獨立書店老闆', tier: [1, 2], edu: ['bachelor', 'master'] },
  { name: '電子廠工程師', tier: [3, 5], edu: ['bachelor', 'master'] },
  { name: '社工', tier: [2, 3], edu: ['bachelor', 'master'] },
  { name: '空服員', tier: [3, 4], edu: ['bachelor', 'highschool'] },
  { name: '樂團鼓手兼音樂老師', tier: [1, 2], edu: ['highschool', 'bachelor'] },
  { name: '建築師', tier: [3, 5], edu: ['master', 'bachelor'] },
  { name: '小農', tier: [1, 3], edu: ['highschool', 'vocational', 'bachelor'] },
  { name: '銀行理專', tier: [3, 4], edu: ['bachelor', 'master'] },
  { name: '醫師', tier: [5, 5], edu: ['doctorate', 'master'] },
  { name: '新創公司產品經理', tier: [3, 5], edu: ['bachelor', 'master'] },
  { name: '健身教練', tier: [2, 3], edu: ['highschool', 'vocational', 'bachelor'] },
  { name: '美髮設計師', tier: [2, 3], edu: ['highschool', 'vocational'] },
  { name: '記者', tier: [2, 3], edu: ['bachelor', 'master'] },
  { name: '博士後研究員', tier: [2, 3], edu: ['doctorate'] },
  { name: '水電師傅', tier: [3, 4], edu: ['highschool', 'vocational'] },
  { name: '獸醫', tier: [3, 4], edu: ['master', 'doctorate'] },
];

export const GOALS = [
  '想在四十歲前存到一筆能讓自己喘口氣的錢',
  '想把老家那間店撐下去',
  '想出國住幾年，看看另一種生活',
  '想寫完一本一直沒寫完的書',
  '想讓家人不要再為錢吵架',
  '想升到主管，證明自己做得到',
  '想要一個不用解釋太多的家',
  '想找回生病前的身體',
  '想學會不再討好每一個人',
  '想開一間自己的工作室',
  '想照顧好年邁的父母',
  '想把日子過得慢一點',
  '想成為讓孩子驕傲的大人',
  '想換一個完全不同的行業',
  '想在山邊有一個小房子',
  '想好好跟過去和解',
];

export const INTROS_BY_TRAIT = {
  extravert: ['笑起來會讓整桌人都跟著笑', '總是知道哪裡有好玩的事', '跟誰都能聊上幾句'],
  introvert: ['說話不多，但每句都算數', '習慣先聽完別人再開口', '比起熱鬧，更喜歡一個人散步'],
  open: ['對奇怪的東西都有興趣', '書架上什麼類型的書都有', '常常突然想去沒去過的地方'],
  conscientious: ['行事曆排得很滿也很準時', '答應的事一定做到', '房間永遠整齊得讓人緊張'],
  warm: ['會記得你說過不吃香菜', '朋友有事總是第一個到', '對陌生的貓狗也很溫柔'],
  sharp: ['講話直接，偶爾直接得有點刺', '對世界有很多自己的看法', '很快就能看穿場面話'],
} as const;

export const SECRET_HOPES = [
  '希望有人能主動問一次「你今天還好嗎」',
  '希望有一天不用再證明自己',
  '希望家裡的人能接受自己真正想過的生活',
  '希望被選擇，而不是被將就',
  '希望能有一段不需要猜的關係',
  '希望自己能夠不再害怕被丟下',
  '希望保有一個誰也不能碰的角落',
  '希望晚年身邊有人一起看海',
];

export const MEET_PLACES = {
  friends: '朋友聚會',
  app: '交友軟體',
  work: '工作場合',
  class: '週末課程',
  club: '興趣社團',
  travel: '一趟旅行',
  wedding: '朋友的婚禮',
  neighbor: '同一棟樓',
  chance: '一次偶然',
  reunion: '多年後的重逢',
  intro: '長輩介紹',
  online: '線上社群',
};
