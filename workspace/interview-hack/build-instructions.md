# Windows版本编译说明

## 📦 编译Windows版本

### 方法1：在Mac上交叉编译Windows版本

#### 安装Wine（可选，用于测试）
```bash
# 安装Homebrew（如果还没有）
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 安装Wine
brew install --cask wine-stable
```

#### 编译Windows版本
```bash
# 编译Windows版本（推荐）
npm run build:win

# 或者编译所有平台版本
npm run dist:all
```

### 方法2：在Windows系统上编译

#### 系统要求
- Windows 10 或更高版本
- Node.js 14+ 
- npm 6+
- Git

#### 安装步骤
```bash
# 1. 克隆项目
git clone <项目地址>
cd interview-hack

# 2. 安装依赖
npm install

# 3. 编译Windows版本
npm run build:win
```

## 🎯 编译输出

编译完成后，你会在 `dist` 目录找到以下文件：

### Windows版本输出文件：
- `interview-hack Setup 1.0.0.exe` - 安装程序（推荐）
- `interview-hack 1.0.0.exe` - 便携版程序
- `interview-hack-1.0.0-win.zip` - 压缩包版本

### 所有平台输出：
```
dist/
├── interview-hack Setup 1.0.0.exe          # Windows安装程序
├── interview-hack 1.0.0.exe                # Windows便携版
├── interview-hack-1.0.0.dmg                # macOS版本
├── interview-hack-1.0.0.AppImage           # Linux版本
└── latest.yml                              # 更新配置文件
```

## ⚙️ 编译选项说明

### 目标平台
- `--win` - 仅编译Windows版本
- `--mac` - 仅编译macOS版本  
- `--linux` - 仅编译Linux版本

### 架构支持
- `x64` - 64位系统（推荐）
- `ia32` - 32位系统

### 输出格式
- `nsis` - Windows安装程序
- `portable` - 便携版程序
- `zip` - 压缩包版本

## 🔧 常见问题解决

### 1. 编译失败
```bash
# 清理缓存重新编译
npm run clean
npm install
npm run build:win
```

### 2. 权限问题
```bash
# Windows上以管理员身份运行
# macOS/Linux上添加sudo权限
sudo npm run build:win
```

### 3. 依赖缺失
```bash
# 重新安装所有依赖
rm -rf node_modules
npm install
```

### 4. 图标问题
- 确保 `assets/icon.ico` 文件存在
- 图标格式必须是 `.ico` 文件
- 建议尺寸：256x256px

## 📱 测试Windows版本

### 在Mac上测试（使用Wine）
```bash
# 安装Wine后运行
wine "dist/interview-hack Setup 1.0.0.exe"
```

### 在Windows上测试
1. 双击 `interview-hack Setup 1.0.0.exe` 安装
2. 或直接运行 `interview-hack 1.0.0.exe` 便携版

## 🚀 分发建议

### 推荐分发方式：
1. **安装程序版**：`interview-hack Setup 1.0.0.exe`
   - 适合大多数用户
   - 自动创建桌面快捷方式
   - 支持卸载

2. **便携版**：`interview-hack 1.0.0.exe` 
   - 适合不想安装的用户
   - 可以放在U盘中使用
   - 绿色免安装

### 系统要求说明：
- Windows 10 或更高版本
- 4GB RAM（推荐8GB+）
- 100MB 可用磁盘空间
- 麦克风权限（语音识别）
- 屏幕录制权限（屏幕监控）

## 💡 优化建议

### 1. 减小文件大小
在 `package.json` 中配置：
```json
"build": {
  "compression": "maximum",
  "nsis": {
    "oneClick": false,
    "allowToChangeInstallationDirectory": true
  }
}
```

### 2. 添加自动更新
```bash
npm install electron-updater --save
```

### 3. 代码签名（可选）
```json
"win": {
  "certificateFile": "path/to/certificate.pfx",
  "certificatePassword": "password"
}
```