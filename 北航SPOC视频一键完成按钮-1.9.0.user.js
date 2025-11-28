// ==UserScript==
// @name         北航SPOC视频一键完成按钮
// @namespace    https://github.com/userscript规范
// @version      1.9.0
// @description  修复新视频打开时按钮状态异常问题，每次加载新视频重置按钮状态
// @author       脚本开发者
// @match        *://spoc.buaa.edu.cn/spocnew/mycourse/coursecenter/*
// @match        *://spoc.buaa.edu.cn/spocnew/mycourse/substance/*
// @icon         https://spoc.buaa.edu.cn/favicon.ico
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // 配置常量
    const APP_CONFIG = {
        LOG_PREFIX: '[BUAA-SPOC-EndBtn]',
        TARGET_VIDEO_ID: 'myVideo_html5_api',
        TARGET_CONTAINER_ID: 'myVideo',
        BTN_ID: 'spoc-oneclick-end-btn',
        RETRY_INTERVAL: 1000,
        MAX_RETRIES: 15,
        BTN_STYLE: {
            position: 'absolute',
            top: '20px',
            right: '20px',
            zIndex: '9999',
            padding: '8px 16px',
            backgroundColor: '#2d8cf0',
            color: '#ffffff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer',
            boxShadow: '0 3px 10px rgba(45, 140, 240, 0.3)',
            transition: 'all 0.2s ease'
        },
        BTN_DISABLED_STYLE: {
            backgroundColor: '#c9cdd4',
            cursor: 'not-allowed',
            boxShadow: 'none'
        }
    };

    // 全局状态
    let state = {
        processedViewButtons: new Set(),
        currentVideoId: null,  // 新增：记录当前视频ID，用于检测视频切换
        isFindingVideo: false
    };

    // 清除旧按钮（关键修复）
    function removeOldEndBtn() {
        const oldBtn = document.getElementById(APP_CONFIG.BTN_ID);
        if (oldBtn) {
            oldBtn.remove();
            console.log(`${APP_CONFIG.LOG_PREFIX} 已移除旧按钮`);
        }
    }

    // 创建新按钮（每次调用创建全新实例）
    function createOneclickEndBtn() {
        const btn = document.createElement('button');
        btn.id = APP_CONFIG.BTN_ID;
        btn.innerText = '一键完成';
        btn.disabled = false;

        // 应用默认样式
        Object.keys(APP_CONFIG.BTN_STYLE).forEach(styleKey => {
            btn.style[styleKey] = APP_CONFIG.BTN_STYLE[styleKey];
        });

        // 绑定hover效果
        btn.addEventListener('mouseover', () => {
            if (!btn.disabled) {
                btn.style.backgroundColor = '#1d73e8';
                btn.style.transform = 'translateY(-1px)';
            }
        });
        btn.addEventListener('mouseout', () => {
            if (!btn.disabled) {
                btn.style.backgroundColor = APP_CONFIG.BTN_STYLE.backgroundColor;
                btn.style.transform = 'translateY(0)';
            }
        });

        // 绑定点击事件
        btn.addEventListener('click', handleEndBtnClick);
        return btn;
    }

    // 按钮点击处理
    function handleEndBtnClick() {
        const video = document.getElementById(APP_CONFIG.TARGET_VIDEO_ID);
        const endBtn = document.getElementById(APP_CONFIG.BTN_ID);

        if (!video || video.tagName !== 'VIDEO') {
            alert(`${APP_CONFIG.LOG_PREFIX} 未找到视频，请稍等后重试！`);
            return;
        }

        // 按钮置为禁用状态
        endBtn.disabled = true;
        endBtn.innerText = '处理中...';
        Object.keys(APP_CONFIG.BTN_DISABLED_STYLE).forEach(styleKey => {
            endBtn.style[styleKey] = APP_CONFIG.BTN_DISABLED_STYLE[styleKey];
        });

        try {
            // 跳转到视频末尾
            const videoDuration = video.duration;
            if (!isNaN(videoDuration)) {
                video.currentTime = videoDuration;
                console.log(`${APP_CONFIG.LOG_PREFIX} 视频已跳转至末尾：${videoDuration.toFixed(2)}s`);
            }

            // 同步进度状态
            window.e = window.e || {};
            window.e.bfjd = 100;
            window.e.bfsj = videoDuration || 0;
            window.e.sfyd = '1';

            // 触发结束事件
            const endedEvent = new Event('ended', { bubbles: true, cancelable: true });
            video.dispatchEvent(endedEvent);
            endBtn.innerText = '已完成';

        } catch (error) {
            // 异常恢复
            endBtn.disabled = false;
            endBtn.innerText = '重试';
            Object.keys(APP_CONFIG.BTN_STYLE).forEach(styleKey => {
                endBtn.style[styleKey] = APP_CONFIG.BTN_STYLE[styleKey];
            });
            console.error(`${APP_CONFIG.LOG_PREFIX} 处理失败：`, error);
            alert(`${APP_CONFIG.LOG_PREFIX} 操作失败，请重试！`);
        }
    }

    // 挂载按钮到容器
    function mountEndBtnToContainer(videoContainer) {
        if (!videoContainer || document.getElementById(APP_CONFIG.BTN_ID)) return;

        // 确保容器为相对定位
        if (getComputedStyle(videoContainer).position === 'static') {
            videoContainer.style.position = 'relative';
        }

        // 挂载新按钮
        const endBtn = createOneclickEndBtn();
        videoContainer.appendChild(endBtn);
        console.log(`${APP_CONFIG.LOG_PREFIX} 一键完成按钮已挂载`);
    }

    // 查找视频并挂载按钮（核心修复逻辑）
    function findVideoAndMountBtn(retryCount = 0) {
        if (state.isFindingVideo) return;
        state.isFindingVideo = true;

        const videoContainer = document.getElementById(APP_CONFIG.TARGET_CONTAINER_ID);
        const video = document.getElementById(APP_CONFIG.TARGET_VIDEO_ID);

        // 检测视频是否切换（通过视频元素实例变化判断）
        const videoChanged = video && state.currentVideoId !== video.id;

        // 如果视频已切换或首次加载，强制重置按钮
        if (videoChanged || (video && !state.currentVideoId)) {
            state.currentVideoId = video ? video.id : null;
            removeOldEndBtn();  // 移除旧按钮
            console.log(`${APP_CONFIG.LOG_PREFIX} 检测到新视频，重置按钮状态`);
        }

        // 成功找到则挂载按钮
        if (videoContainer && video && video.tagName === 'VIDEO') {
            mountEndBtnToContainer(videoContainer);
            state.isFindingVideo = false;
            return;
        }

        // 重试逻辑
        if (retryCount < APP_CONFIG.MAX_RETRIES) {
            setTimeout(() => {
                state.isFindingVideo = false;
                findVideoAndMountBtn(retryCount + 1);
            }, APP_CONFIG.RETRY_INTERVAL);
            return;
        }

        // 超出重试次数
        console.warn(`${APP_CONFIG.LOG_PREFIX} 未找到视频相关元素`);
        state.isFindingVideo = false;
    }

    // 检查新增的查看按钮
    function checkNewViewButtons() {
        const xpath = "//button[contains(@class, 'ivu-btn-info') and contains(@class, 'ivu-btn-small') and .//span[text()='查看']]";
        const xpathResult = document.evaluate(xpath, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);

        for (let i = 0; i < xpathResult.snapshotLength; i++) {
            const viewBtn = xpathResult.snapshotItem(i);
            if (!state.processedViewButtons.has(viewBtn)) {
                bindViewBtnClick(viewBtn);
                state.processedViewButtons.add(viewBtn);
            }
        }
    }

    // 绑定查看按钮点击事件
    function bindViewBtnClick(viewBtn) {
        viewBtn.addEventListener('click', () => {
            // 点击查看按钮时强制重置视频ID，确保识别为新视频
            state.currentVideoId = null;
            console.log(`${APP_CONFIG.LOG_PREFIX} 查看按钮被点击，准备加载新视频`);
            setTimeout(findVideoAndMountBtn, 1000);
        });
    }

    // 启动查看按钮监测器
    function startViewBtnMonitor() {
        const observer = new MutationObserver((mutations) => {
            mutations.forEach(mutation => {
                if (mutation.addedNodes.length > 0) {
                    checkNewViewButtons();
                }
            });
        });

        observer.observe(document.body, { childList: true, subtree: true });
        checkNewViewButtons();
    }

    // 初始化脚本
    function initScript() {
        console.log(`${APP_CONFIG.LOG_PREFIX} 脚本启动（v${GM_info.script.version}）`);
        setTimeout(startViewBtnMonitor, 1500);
    }

    // 启动脚本
    initScript();
})();
