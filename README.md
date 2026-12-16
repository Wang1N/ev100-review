# NeuroReview

中文逐轮检查评审工具。演示病例、模型输出、病理和影像均为虚构，不能用于临床决策。图标来自 Lucide，许可见 LICENSE-lucide.txt。

直接用浏览器打开 index.html，或在 GitHub 的 Settings > Pages 选择 Deploy from a branch，选择 main 和 / (root)。

- 从“载入病例”选择受支持的 EV100 离线评审 HTML 或包含 dataset 和 cases 的 JSON。页面只解析数据，不执行导入文件中的脚本。
- 为每项检查评价必要性和时机，可填写评语和病例总评。进度按已完成两个必评项的检查数量计算。
- 填写评审代号，离开或切换病例库前导出评分 JSON。下次先载入相同病例库，再载入评分。
- 页面没有账号系统或云端保存。公开演示站请只用虚构数据。涉及真实数据时，仅在经批准的受控环境中使用核验过的离线副本。病例包、评分和任何身份信息均不得提交到仓库。

发布文件只有 index.html、style.css、app.js、demo.js、LICENSE-lucide.txt、README.md 和 .gitignore。
