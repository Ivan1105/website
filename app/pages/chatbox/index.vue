<template>
  <div class="chatbox-page">
    <div class="chat-page-heading">
      <div><p class="eyebrow">A SPACE FOR IDEAS</p><h1>让对话，带来新灵感。</h1></div>
      <p class="muted">从一个问题开始。</p>
    </div>
    <div class="chatbox-container">
      <aside class="desktop-conversations surface-card" aria-label="会话列表">
        <ConversationList :conversations="conversations" :selected="currentConversationId" :pending="conversationsLoading"
          :unread-by-thread="notificationStore.unreadByThread"
          :error="conversationsError" :disabled="conversationSelectionDisabled" @select="selectConversation" />
      </aside>
      <section class="chat-area surface-card" aria-label="聊天">
        <header class="chat-header">
          <v-dialog v-model="drawerOpen" class="conversation-drawer" content-class="conversation-drawer-content"
            aria-label="会话列表" transition="slide-x-transition" max-width="340">
            <template #activator="{ props }">
              <v-btn v-bind="props" icon="mdi-menu" variant="text" class="mobile-conversations-toggle" aria-label="打开会话列表" />
            </template>
            <v-card class="drawer-card">
              <ConversationList :conversations="conversations" :selected="currentConversationId" :pending="conversationsLoading"
                :unread-by-thread="notificationStore.unreadByThread"
                :error="conversationsError" :disabled="conversationSelectionDisabled" @select="selectConversation">
                <template #actions><v-btn icon="mdi-close" variant="text" aria-label="关闭会话列表" @click="drawerOpen = false" /></template>
              </ConversationList>
            </v-card>
          </v-dialog>
          <v-avatar color="surface-variant" size="42" class="header-avatar">
            <v-img v-if="currentConversation?.avatar" :src="assetUrl(currentConversation.avatar)" alt="" cover><template #error><v-icon icon="mdi-chat-outline" /></template></v-img>
            <v-icon v-else icon="mdi-chat-outline" color="secondary" />
          </v-avatar>
          <div class="chat-header-text">
            <h2>{{ currentConversation?.display_name || '聊天空间' }}</h2>
            <p>{{ currentConversation ? '把你的想法，写在这里。' : '选择一个会话，开始交流。' }}</p>
          </div>
          <v-tooltip v-if="currentConversation?.name === 'mikuAgent' && appStore.isLoggedIn && !authRequired"
            text="情绪状态" location="bottom">
            <template #activator="{ props }">
              <v-btn v-bind="props" icon="mdi-emoticon-outline" variant="text" color="secondary" size="small"
                class="chat-settings-trigger" aria-label="情绪状态"
                @click="openChatSettingsPage('emotion')" />
            </template>
          </v-tooltip>
          <v-menu v-if="currentConversation && !authRequired" v-model="settingsMenuOpen" location="bottom end"
            :close-on-content-click="false" offset="8">
            <template #activator="{ props }">
              <v-btn v-bind="props" icon="mdi-cog-outline" variant="text" color="secondary" size="small"
                class="chat-settings-trigger" :disabled="conversationSelectionDisabled" aria-label="打开设置" />
            </template>
            <v-list class="chat-settings-menu" density="compact" aria-label="聊天设置">
              <v-list-item class="chat-setting-item" prepend-icon="mdi-bell-outline" append-icon="mdi-chevron-right"
                @click="openChatSettingsPage('proactive')">
                <v-list-item-title>主动提醒功能</v-list-item-title>
                <v-list-item-subtitle class="chat-setting-description">
                  {{ currentConversation.proactive_enabled ? '已开启' : '已关闭' }}
                </v-list-item-subtitle>
              </v-list-item>
              <v-list-item class="chat-setting-item" prepend-icon="mdi-account-edit-outline"
                @click="openChatSettingsPage('profile')">
                <v-list-item-title>个人资料</v-list-item-title>
                <v-list-item-subtitle class="chat-setting-description">
                  告诉 Miku 如何称呼你，以及你的城市、时区和生日。
                </v-list-item-subtitle>
              </v-list-item>
              <v-list-item class="chat-setting-item" prepend-icon="mdi-shield-key-outline"
                @click="openChatSettingsPage('services')">
                <v-list-item-title>第三方服务授权</v-list-item-title>
                <v-list-item-subtitle class="chat-setting-description">
                  连接邮箱或授权第三方应用后，可在对话中使用对应的服务能力。
                </v-list-item-subtitle>
              </v-list-item>
              <v-divider />
              <v-list-item class="chat-setting-item" prepend-icon="mdi-chat-plus-outline" :disabled="conversationSelectionDisabled"
                @click="openClearContextDialog">
                <v-list-item-title>新建会话</v-list-item-title>
                <v-list-item-subtitle class="chat-setting-description">
                  开始一段新的对话，已有记忆会继续保留。
                </v-list-item-subtitle>
              </v-list-item>
            </v-list>
          </v-menu>
        </header>
        <div ref="messagesAreaRef" class="messages-area" tabindex="0" aria-label="消息记录" :aria-busy="loading || sending"
          @scroll.passive="onMessagesScroll" @load.capture="onMessageImageSettled" @error.capture="onMessageImageSettled">
          <div v-if="conversationsLoading || loading" class="chat-state" role="status">
            <v-progress-circular indeterminate color="secondary" size="28" width="2" /><p>正在加载{{ conversationsLoading ? '会话' : '消息' }}…</p>
          </div>
          <div v-else-if="authRequired || conversationsError || messagesError" class="chat-state" role="status">
            <span class="state-icon"><v-icon icon="mdi-alert-circle-outline" color="error" size="30" /></span>
            <h3>{{ authRequired ? '需要重新登录' : '暂时无法加载' }}</h3><p>{{ authRequired ? authErrorMessage : (conversationsError || messagesError) }}</p><p v-if="!authRequired">请稍后刷新页面再试。</p>
            <v-btn v-if="authRequired || !appStore.isLoggedIn" to="/login" variant="text" color="secondary" append-icon="mdi-arrow-right">前往登录</v-btn>
          </div>
          <div v-else-if="!currentConversation" class="chat-state">
            <span class="state-icon"><v-icon icon="mdi-chat-outline" size="32" /></span>
            <p class="eyebrow">A NEW CONVERSATION</p><h3>对话，从这里开始</h3>
            <p>暂无可用会话。{{ appStore.isLoggedIn ? '请稍后再来看看。' : '可以先登录你的账户。' }}</p>
            <v-btn v-if="!appStore.isLoggedIn" to="/login" color="primary" append-icon="mdi-arrow-right">前往登录</v-btn>
          </div>
          <div v-else-if="!currentMessages.length" class="chat-state">
            <span class="state-icon"><v-icon icon="mdi-forum-outline" size="32" /></span>
            <p class="eyebrow">A LITTLE INSPIRATION</p><h3>今天，想聊些什么？</h3><p>分享一个想法，或提出你的第一个问题。</p>
          </div>
          <template v-else>
            <div v-if="messagesHasMore || loadingMore" v-intersect="onHistoryIntersect" class="history-loader"
              role="status" :aria-label="historyLoaderLabel">
              <template v-if="loadingMore">
                <v-progress-circular indeterminate color="secondary" size="18" width="2" />
                <span>正在加载更早的消息…</span>
              </template>
              <v-btn v-else-if="historyLoadError" variant="text" color="secondary" size="small"
                prepend-icon="mdi-refresh" @click="loadOlderMessages">加载失败，点击重试</v-btn>
              <template v-else>
                <v-icon icon="mdi-history" size="18" />
                <span>继续向上查看更早的消息</span>
              </template>
            </div>
            <article v-for="msg in displayedMessages" :key="msg.key" class="message-row"
              :class="{ 'message-self': msg.role === 'user', 'message-signal': msg.role === 'signal' || msg.role === 'stream-error' }"
              :aria-label="msg.venueCard ? '场馆地图' : msg.mediaCard ? '演出媒体' : msg.role === 'user' ? '我的消息' : msg.role === 'signal' ? '系统提醒' : msg.role === 'stream-error' ? '回复错误' : '回复'">
              <div v-if="msg.role === 'signal'" class="signal-message">
                <span>触发系统提醒</span>
                <span aria-hidden="true">·</span>
                <time :datetime="msg.createdAt">{{ formatTime(msg.createdAt) }}</time>
              </div>
              <div v-else-if="msg.role === 'stream-error'" class="signal-message stream-error-message">
                <span>连接失败</span>
                <span aria-hidden="true">·</span>
                <time :datetime="msg.createdAt">{{ formatTime(msg.createdAt) }}</time>
              </div>
              <template v-else>
                <v-avatar color="surface-variant" size="32" class="message-avatar" aria-hidden="true">
                  <v-img v-if="msg.role === 'user' && appStore.userInfo?.avatar" :src="assetUrl(appStore.userInfo.avatar)" alt="" cover>
                    <template #error><v-icon icon="mdi-account-outline" size="18" /></template>
                  </v-img>
                  <v-img v-else-if="msg.role !== 'user' && currentConversation?.avatar" :src="assetUrl(currentConversation.avatar)" alt="" cover>
                    <template #error><v-icon icon="mdi-chat-outline" size="18" color="secondary" /></template>
                  </v-img>
                  <v-icon v-else :icon="msg.role === 'user' ? 'mdi-account-outline' : 'mdi-chat-outline'" size="18"
                    :color="msg.role === 'user' ? undefined : 'secondary'" />
                </v-avatar>
                <div class="message-bubble-wrapper" :class="{ 'message-card-wrapper': msg.venueCard || msg.mediaCard }">
                  <span class="message-author">{{ msg.role === 'user' ? '我' : currentConversation?.display_name }}</span>
                  <ChatVenueCard v-if="msg.venueCard" :venue="msg.venueCard.venue"
                    :tour-name="msg.venueCard.tourName" :load-map="loadVenueMap" />
                  <ChatTourMediaCard v-else-if="msg.mediaCard" :media="msg.mediaCard.media" :tour-name="msg.mediaCard.tourName" />
                  <div v-else class="message-bubble" :class="{
                    'bubble-self': msg.role === 'user',
                    'bubble-other': msg.role !== 'user',
                    'bubble-images-only': msg.role === 'user' && msg.attachments?.length && !msg.content.trim(),
                  }">
                    <div v-if="msg.loading && !msg.content && !msg.toolCalls?.length" class="reply-loading" role="status"><v-progress-circular indeterminate size="18" width="2" color="secondary" /> 正在回复…</div>
                    <template v-else-if="msg.role === 'user'">
                      <div v-if="msg.attachments?.length" class="chat-message-images">
                        <button v-for="(attachment, index) in msg.attachments" :key="index" type="button"
                          :aria-label="`预览聊天图片 ${index + 1}`" aria-haspopup="dialog"
                          @click="openImagePreview(msg.attachments, index, $event)">
                          <img :src="attachment.url" :alt="`聊天图片 ${index + 1}`" loading="lazy" />
                        </button>
                      </div>
                      <p v-if="msg.content.trim()" class="message-text">{{ msg.content }}</p>
                    </template>
                    <template v-else>
                      <div v-if="msg.content" class="message-text markdown-content" v-html="renderAssistantMessage(msg)" />
                      <section v-if="msg.sources?.length" class="message-sources" aria-label="参考来源">
                        <div class="message-sources-heading">
                          <v-icon icon="mdi-link-variant" size="16" aria-hidden="true" />
                          <span>参考来源</span>
                        </div>
                        <div class="message-sources-list">
                          <a v-for="source in msg.sources" :key="source.url" :href="source.url"
                            class="message-source" target="_blank" rel="noopener noreferrer">
                            <span class="message-source-copy">
                              <span class="message-source-title">{{ source.title }}</span>
                              <span class="message-source-domain">{{ sourceHostname(source.url) }}</span>
                            </span>
                            <v-icon icon="mdi-open-in-new" size="15" aria-hidden="true" />
                          </a>
                        </div>
                      </section>
                      <div v-if="msg.toolCalls?.length" class="tool-status-list" aria-live="polite">
                        <div v-for="toolCall in msg.toolCalls" :key="toolCall.id" class="tool-status"
                          :class="`tool-status-${toolCall.status}`" role="status"
                          @animationend="removeCompletedToolCall($event, msg.key, toolCall.id, toolCall.status)">
                          <v-progress-circular v-if="toolCall.status === 'running'" indeterminate size="16" width="2" color="secondary" />
                          <v-icon v-else-if="toolCall.status === 'success'" icon="mdi-check-circle-outline" color="success" size="18" />
                          <v-icon v-else icon="mdi-alert-circle-outline" color="error" size="18" />
                          <span>{{ toolCallLabel(toolCall) }}</span>
                        </div>
                      </div>
                    </template>
                  </div>
                  <time class="message-time" :datetime="msg.createdAt">{{ formatTime(msg.createdAt) }}</time>
                </div>
              </template>
            </article>
          </template>
        </div>
        <div v-if="currentConversation && !authRequired" class="input-area">
          <ul v-if="selectedImages.length" class="chat-image-drafts" aria-label="待发送图片">
            <li v-for="image in selectedImages" :key="image.id" class="chat-image-draft">
              <img :src="image.previewUrl" :alt="image.file.name" />
              <button type="button" class="chat-image-remove" :aria-label="`移除 ${image.file.name}`"
                :disabled="submittingMessage" @click="removeSelectedImage(image)">
                <v-icon icon="mdi-close" size="14" aria-hidden="true" />
              </button>
              <div v-if="image.status === 'uploading'" class="chat-image-upload-status" role="status">上传中…</div>
              <v-btn v-else-if="image.status === 'failed'" size="x-small" class="chat-image-upload-status"
                :title="image.error" :aria-label="`重试上传 ${image.file.name}`" @click="uploadSelectedImage(image)">重试</v-btn>
            </li>
          </ul>
          <div class="input-tools">
            <input ref="imageInput" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden @change="onImageSelection" />
            <v-btn type="button" icon="mdi-image-plus-outline" size="small" variant="text" aria-label="添加图片"
              :disabled="loading || creatingThread || submittingMessage || selectedImages.length >= MAX_CHAT_IMAGES"
              @click="imageInput?.click()" />
          </div>
          <form class="input-row" @submit.prevent="sendMessage">
            <v-textarea id="chat-message" v-model="inputMessage" placeholder="输入你的想法…" auto-grow rows="1" max-rows="5"
              hide-details class="message-input" :disabled="loading || creatingThread || submittingMessage"
              @keydown="onMessageKeydown" @paste="onImagePaste" />
            <v-btn type="submit" color="primary" :disabled="!canSendMessage" class="send-btn"
              :prepend-icon="sending ? 'mdi-dots-horizontal' : 'mdi-send-outline'">{{ submittingMessage ? '发送中' : sending ? '回复中' : '发送' }}</v-btn>
          </form>
          <div class="input-note"><span>Enter 发送 · Shift + Enter 换行</span><span role="status" aria-live="polite">{{ sending ? '正在接收回复…' : '' }}</span></div>
        </div>
      </section>
    </div>
    <ChatImagePreview v-if="imagePreview" :images="imagePreview.urls" :thumbnails="imagePreview.thumbnails"
      :initial-index="imagePreview.index" @closed="finishImagePreview" />
    <v-dialog v-model="clearContextDialogOpen" :persistent="creatingThread" max-width="440">
      <v-card>
        <v-card-title>新建会话</v-card-title>
        <v-card-text>确认开始一段新的对话吗？当前聊天记录将结束，但已有记忆会继续保留。</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="creatingThread" @click="clearContextDialogOpen = false">取消</v-btn>
          <v-btn color="primary" :loading="creatingThread" :disabled="creatingThread" @click="clearContext">新建会话</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <ChatProactiveSettings v-if="route.query.settings === 'proactive' && currentConversation && !authRequired"
      :key="currentConversation.name" :agent-id="currentConversation.name" :agent-name="currentConversation.display_name"
      :handle-unauthorized="handleUnauthorized" @close="closeChatSettingsPage" @loaded="refreshProactiveStatus" />
    <v-dialog :model-value="route.query.settings === 'emotion'" :close-on-back="false" persistent fullscreen
      transition="dialog-bottom-transition" aria-labelledby="chat-emotion-title">
      <v-card class="email-config-page">
        <v-toolbar class="email-config-toolbar" color="surface" flat>
          <v-btn icon="mdi-arrow-left" variant="text" aria-label="返回聊天" @click="closeChatSettingsPage" />
          <v-toolbar-title id="chat-emotion-title">Miku 的情绪状态</v-toolbar-title>
          <v-btn icon="mdi-close" variant="text" aria-label="关闭情绪状态" @click="closeChatSettingsPage" />
        </v-toolbar>
        <v-divider />
        <v-card-text class="email-config-content">
          <ChatEmotionOverview v-if="route.query.settings === 'emotion'" />
        </v-card-text>
      </v-card>
    </v-dialog>
    <v-dialog :model-value="aiProfileDialogOpen" :close-on-back="false" persistent fullscreen transition="dialog-bottom-transition">
      <v-card class="ai-profile-page">
        <v-toolbar class="email-config-toolbar" color="surface" flat>
          <v-btn icon="mdi-arrow-left" variant="text" aria-label="返回聊天" :disabled="aiProfileSaving"
            @click="closeChatSettingsPage" />
          <v-toolbar-title>个人资料</v-toolbar-title>
          <v-btn icon="mdi-close" variant="text" aria-label="关闭个人资料"
            :disabled="aiProfileSaving" @click="closeChatSettingsPage" />
        </v-toolbar>
        <v-divider />
        <v-card-text class="ai-profile-content">
          <div class="ai-profile-shell">
            <header class="ai-profile-intro">
              <span class="ai-profile-icon" aria-hidden="true">
                <v-icon icon="mdi-account-heart-outline" color="secondary" size="38" />
              </span>
              <div>
                <p class="eyebrow">AI PROFILE</p>
                <h2>让 Miku 更了解你</h2>
                <p>这些信息只用于个性化对话、时间和提醒相关功能。</p>
              </div>
            </header>

            <div v-if="aiProfileLoading" class="ai-profile-state" role="status">
              <v-progress-circular indeterminate color="secondary" size="30" width="2" />
              <p>正在读取个人资料…</p>
            </div>
            <div v-else class="ai-profile-form">
              <v-alert v-if="aiProfileError" type="error" variant="tonal" class="ai-profile-alert">
                {{ aiProfileError }}
              </v-alert>
              <v-alert v-if="aiProfileSuccess" type="success" variant="tonal" class="ai-profile-alert">
                个人资料已更新。
              </v-alert>
              <v-text-field v-model="aiProfileForm.nickname" label="昵称" placeholder="Miku 希望如何称呼你？"
                maxlength="64" counter="64" clearable :disabled="aiProfileSaving" />
              <v-text-field v-model="aiProfileForm.cityname" label="所在城市" placeholder="例如：Hong Kong"
                maxlength="128" counter="128" clearable :disabled="aiProfileSaving" />
              <v-text-field v-model="aiProfileForm.timezone" label="时区" placeholder="例如：Asia/Hong_Kong"
                hint="请输入 IANA 时区名称" persistent-hint maxlength="64" clearable :disabled="aiProfileSaving" />
              <v-text-field v-model="aiProfileForm.birthday" label="生日" type="date" clearable
                :disabled="aiProfileSaving" />
              <div v-if="aiProfileSaveError" class="ai-profile-save-error" role="alert">
                <v-icon icon="mdi-alert-circle-outline" size="18" />
                <span>{{ aiProfileSaveError }}</span>
              </div>
              <div class="ai-profile-actions">
                <v-btn variant="text" :disabled="aiProfileSaving" @click="closeChatSettingsPage">取消</v-btn>
                <v-btn color="primary" :loading="aiProfileSaving" :disabled="!canSaveAiProfile"
                  prepend-icon="mdi-content-save-outline" @click="saveAiProfile">保存资料</v-btn>
              </div>
            </div>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>
    <v-dialog :model-value="serviceConnectionsDialogOpen" :close-on-back="false" persistent fullscreen transition="dialog-bottom-transition">
      <v-card class="email-config-page">
        <v-toolbar class="email-config-toolbar" color="surface" flat>
          <v-btn icon="mdi-arrow-left" variant="text" aria-label="返回聊天" :disabled="serviceConnectionsBusy"
            @click="closeChatSettingsPage" />
          <v-toolbar-title>第三方服务授权</v-toolbar-title>
          <v-btn icon="mdi-close" variant="text" aria-label="关闭第三方服务授权"
            :disabled="serviceConnectionsBusy" @click="closeChatSettingsPage" />
        </v-toolbar>
        <v-divider />
        <v-tabs :model-value="serviceConnectionTab" class="service-connections-tabs" color="secondary" grow
          :disabled="serviceConnectionsBusy" @update:model-value="requestServiceConnectionTab">
          <v-tab value="oauth" prepend-icon="mdi-apps">应用授权</v-tab>
          <v-tab value="email" prepend-icon="mdi-email-outline">邮箱连接</v-tab>
          <v-tab value="subscriptions" prepend-icon="mdi-email-fast-outline">邮件订阅</v-tab>
        </v-tabs>
        <v-divider />
        <v-card-text class="email-config-content">
          <div v-if="serviceConnectionTab === 'email'" class="email-config-shell email-config-shell-wide">
            <header class="email-config-intro">
              <span class="email-config-icon" aria-hidden="true">
                <v-icon icon="mdi-email-sync-outline" color="secondary" size="38" />
              </span>
              <div>
                <p class="eyebrow">EMAIL CONNECTION</p>
                <h2>连接你的邮箱</h2>
                <p>配置邮箱服务器后，可以获取最新邮件并总结邮件内容。</p>
              </div>
            </header>

            <div v-if="mailConfigLoading" class="email-config-state" role="status">
              <v-progress-circular indeterminate color="secondary" size="30" width="2" />
              <p>正在读取邮箱配置…</p>
            </div>

            <div v-else-if="mailConfigLoadError" class="email-config-state" role="alert">
              <v-icon icon="mdi-alert-circle-outline" color="error" size="32" />
              <h3>暂时无法读取配置</h3>
              <p>{{ mailConfigLoadError }}</p>
              <v-btn color="secondary" variant="tonal" prepend-icon="mdi-refresh" @click="loadMailConfig">
                重新加载
              </v-btn>
            </div>

            <div v-else class="email-config-workspace" :class="{ 'email-config-workspace-mobile': mobile }">
              <aside v-show="!mobile || !mailMobileEditorOpen" class="email-account-panel">
                <div class="email-account-panel-header">
                  <div>
                    <strong>邮箱账号</strong>
                    <span>{{ mailConfigs.length }} 个配置</span>
                  </div>
                  <v-btn color="primary" prepend-icon="mdi-plus" size="small" :disabled="mailConfigBusy"
                    @click="requestCreateMailConfig">
                    新增邮箱
                  </v-btn>
                </div>

                <v-list v-if="mailConfigs.length" class="email-account-list" lines="three" nav>
                  <v-list-item v-for="config in mailConfigs" :key="config.id"
                    :active="mailEditorMode === 'edit' && selectedMailConfigId === config.id"
                    active-color="secondary" prepend-icon="mdi-email-outline"
                    :title="mailConfigLabel(config)" :subtitle="`${config.username}\n${formatMailConfigEndpoint(config)}`"
                    :disabled="mailConfigBusy" @click="requestSelectMailConfig(config.id)">
                    <template #append>
                      <v-icon icon="mdi-chevron-right" size="20" />
                    </template>
                  </v-list-item>
                </v-list>

                <div v-else class="email-account-empty">
                  <v-icon icon="mdi-email-plus-outline" color="secondary" size="38" />
                  <strong>还没有邮箱配置</strong>
                  <span>新增一个 IMAP 邮箱，让智能体读取并总结邮件。</span>
                </div>
              </aside>

              <section v-show="!mobile || mailMobileEditorOpen" class="email-editor-panel">
                <v-form v-if="mailEditorMode !== 'none'" class="email-config-form" @submit.prevent="saveMailConfig">
                  <v-btn v-if="mobile" class="email-mobile-back" variant="text" prepend-icon="mdi-arrow-left"
                    :disabled="mailConfigBusy" @click="requestMailListView">
                    返回邮箱列表
                  </v-btn>

                  <div class="email-config-status" aria-live="polite">
                    <v-icon :icon="activeMailConfig ? 'mdi-check-circle-outline' : 'mdi-email-plus-outline'"
                      :color="activeMailConfig ? 'success' : 'secondary'" size="24" />
                    <div>
                      <strong>{{ activeMailConfig ? mailConfigLabel(activeMailConfig) : '新增邮箱连接' }}</strong>
                      <span v-if="activeMailConfig">最近更新：{{ mailConfigUpdatedAt }}</span>
                      <span v-else>填写连接信息并保存后即可启用。</span>
                    </div>
                  </div>

                  <v-alert v-if="mailConfigSuccess" type="success" variant="tonal" density="comfortable">
                    {{ mailConfigSuccess }}
                  </v-alert>
                  <v-alert v-if="mailConfigSaveError" type="error" variant="tonal" density="comfortable" role="alert">
                    {{ mailConfigSaveError }}
                  </v-alert>

                  <v-text-field v-model="mailForm.displayName" label="显示名称（可选）" placeholder="例如：工作邮箱"
                    prepend-inner-icon="mdi-card-account-mail-outline" :disabled="mailConfigBusy"
                    :error-messages="mailFieldMessages('displayName')" @blur="mailTouched.displayName = true" />

                  <v-select v-model="mailForm.endpointKey" :items="mailEndpointOptions" item-title="title" item-value="key"
                    class="email-endpoint-select" label="邮箱服务器" placeholder="请选择邮箱服务器"
                    prepend-inner-icon="mdi-server-outline" variant="outlined" color="secondary"
                    no-data-text="noData.mailServers" :disabled="mailConfigBusy || !mailEndpoints.length"
                    :error-messages="mailFieldMessages('endpoint')" @blur="mailTouched.endpoint = true">
                    <template #selection>
                      <span v-if="selectedMailEndpointHost" class="email-endpoint-selection">
                        <span class="email-endpoint-host">{{ selectedMailEndpointHost }}</span>
                        <span class="email-endpoint-meta">{{ selectedMailEndpointMeta }}</span>
                      </span>
                    </template>
                    <template #item="{ props, item }">
                      <v-list-item v-bind="props" class="email-endpoint-option" :title="item.title"
                        :subtitle="item.subtitle" />
                    </template>
                  </v-select>

                  <v-alert v-if="!mailEndpoints.length" type="warning" variant="tonal" density="comfortable">
                    暂无可用邮箱服务器，请稍后重试。
                  </v-alert>

                  <v-text-field v-model="mailForm.username" label="邮箱用户名" placeholder="name@example.com"
                    prepend-inner-icon="mdi-account-outline" autocomplete="username" :disabled="mailConfigBusy"
                    :error-messages="mailFieldMessages('username')" @blur="mailTouched.username = true" />

                  <v-text-field v-model="mailForm.password"
                    :label="activeMailConfig?.hasPassword ? '新密码（可选）' : '邮箱密码'"
                    :placeholder="activeMailConfig?.hasPassword ? '留空则保留当前密码' : '请输入邮箱密码'"
                    :type="mailPasswordVisible ? 'text' : 'password'" prepend-inner-icon="mdi-lock-outline"
                    autocomplete="new-password" :disabled="mailConfigBusy" :error-messages="mailFieldMessages('password')"
                    @blur="mailTouched.password = true">
                    <template #append-inner>
                      <v-btn :icon="mailPasswordVisible ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" variant="text"
                        width="44" height="44" :aria-label="mailPasswordVisible ? '隐藏邮箱密码' : '显示邮箱密码'"
                        :aria-pressed="mailPasswordVisible" :disabled="mailConfigBusy"
                        @click="mailPasswordVisible = !mailPasswordVisible" />
                    </template>
                  </v-text-field>

                  <p v-if="activeMailConfig?.hasPassword" class="email-password-note">
                    <v-icon icon="mdi-shield-check-outline" size="18" color="success" />
                    已保存邮箱密码；仅在需要更换密码时填写此项。
                  </p>

                  <div class="email-config-actions">
                    <v-btn v-if="activeMailConfig" class="email-config-test-button" color="secondary" variant="tonal"
                      prepend-icon="mdi-connection" :loading="mailConnectionTesting" :disabled="mailConfigBusy"
                      @click="testMailConnection">
                      测试连接
                    </v-btn>
                    <v-btn variant="text" :disabled="mailConfigBusy" @click="cancelMailEditing">取消</v-btn>
                    <v-btn type="submit" color="primary" prepend-icon="mdi-content-save-outline"
                      :loading="mailConfigSaving" :disabled="!canSaveMailConfig">
                      {{ activeMailConfig ? '保存配置' : '创建配置' }}
                    </v-btn>
                  </div>
                </v-form>

                <div v-else class="email-editor-placeholder">
                  <v-icon icon="mdi-email-edit-outline" color="secondary" size="46" />
                  <h3>选择一个邮箱配置</h3>
                  <p>从左侧选择已有账号进行编辑，或新增一个邮箱连接。</p>
                </div>
              </section>
            </div>
          </div>

          <div v-else-if="serviceConnectionTab === 'oauth'" class="email-config-shell">
            <header class="email-config-intro">
              <span class="email-config-icon" aria-hidden="true">
                <v-icon icon="mdi-connection" color="secondary" size="38" />
              </span>
              <div>
                <p class="eyebrow">THIRD-PARTY SERVICES</p>
                <h2>连接第三方服务</h2>
                <p>授权外部服务，为对话扩展更多可用能力。</p>
              </div>
            </header>

            <div v-if="oauthServicesLoading" class="email-config-state" role="status">
              <v-progress-circular indeterminate color="secondary" size="30" width="2" />
              <p>正在读取第三方服务…</p>
            </div>

            <div v-else-if="oauthServicesError" class="email-config-state" role="alert">
              <v-icon icon="mdi-alert-circle-outline" color="error" size="32" />
              <h3>暂时无法读取服务</h3>
              <p>{{ oauthServicesError }}</p>
              <v-btn color="secondary" variant="tonal" prepend-icon="mdi-refresh" @click="loadOAuthServices">
                重新加载
              </v-btn>
            </div>

            <div v-else-if="!oauthServices.length" class="email-config-state" role="status">
              <v-icon icon="mdi-connection" color="secondary" size="38" />
              <h3>暂无可用服务</h3>
              <p>当前没有可授权的第三方服务，请稍后再来看看。</p>
            </div>

            <div v-else class="oauth-service-list" aria-label="第三方服务列表">
              <article v-for="service in oauthServices" :key="service.appKey" class="oauth-service-row">
                <div class="oauth-service-summary">
                  <v-avatar size="48" color="surface-variant" class="oauth-service-avatar">
                    <v-img v-if="assetUrl(service.iconPath, 'apps')" :src="assetUrl(service.iconPath, 'apps')"
                      :alt="`${service.displayName} 图标`" cover>
                      <template #error>
                        <v-icon icon="mdi-apps" color="secondary" size="24" aria-hidden="true" />
                      </template>
                    </v-img>
                    <v-icon v-else icon="mdi-apps" color="secondary" size="24" aria-hidden="true" />
                  </v-avatar>

                  <div class="oauth-service-main">
                    <div class="oauth-service-heading">
                      <div class="oauth-service-title">
                        <h3>{{ service.displayName }}</h3>
                        <span>{{ service.appKey }}</span>
                      </div>
                      <v-chip :color="service.connected ? 'success' : undefined" variant="tonal" size="small"
                        :prepend-icon="service.connected ? 'mdi-check-circle-outline' : 'mdi-link-off'">
                        {{ service.connected ? '已连接' : '未连接' }}
                      </v-chip>
                    </div>

                    <dl v-if="service.status || service.scope || service.expiresAt" class="oauth-service-meta">
                      <div v-if="service.status">
                        <dt>状态</dt>
                        <dd>{{ service.status }}</dd>
                      </div>
                      <div v-if="service.scope">
                        <dt>授权范围</dt>
                        <dd>{{ service.scope }}</dd>
                      </div>
                      <div v-if="service.expiresAt">
                        <dt>到期时间</dt>
                        <dd>{{ formatOAuthExpiresAt(service.expiresAt) }}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <v-btn class="oauth-service-action" :color="service.connected ? 'error' : 'primary'"
                  :variant="service.connected ? 'tonal' : 'flat'"
                  :prepend-icon="service.connected ? 'mdi-link-off' : 'mdi-open-in-new'"
                  :loading="oauthAuthorizingAppKey === service.appKey || oauthRevokingAppKey === service.appKey"
                  :disabled="oauthActionPending"
                  :title="service.connected ? '取消该服务的授权' : '将在新标签页中打开授权页面'"
                  @click="service.connected ? openOAuthRevokeDialog(service) : authorizeOAuthService(service)">
                  {{ service.connected ? '取消授权' : '授权' }}
                </v-btn>
              </article>
            </div>
          </div>

          <div v-else class="email-config-shell email-config-shell-wide">
            <header class="email-config-intro">
              <span class="email-config-icon" aria-hidden="true">
                <v-icon icon="mdi-email-fast-outline" color="secondary" size="38" />
              </span>
              <div>
                <p class="eyebrow">MAIL NOTIFICATIONS</p>
                <h2>新邮件通知</h2>
                <p>管理 Outlook 与 IMAP 邮箱的新邮件订阅，并通过当前 Agent 接收提醒。</p>
              </div>
            </header>

            <div v-if="mailSubscriptionsLoading" class="email-config-state" role="status">
              <v-progress-circular indeterminate color="secondary" size="30" width="2" />
              <p>正在读取邮件订阅状态…</p>
            </div>

            <div v-else class="mail-subscription-panel">
              <section class="mail-subscription-section" aria-labelledby="outlook-subscription-heading">
                <div class="mail-subscription-section-heading">
                  <div>
                    <h3 id="outlook-subscription-heading">Outlook</h3>
                    <p>通过 Microsoft 授权每 10 分钟检查一次 Inbox 新邮件。</p>
                  </div>
                </div>

                <v-alert v-if="outlookSubscriptionLoadError" type="error" variant="tonal" density="comfortable"
                  class="outlook-subscription-alert" role="alert">
                  {{ outlookSubscriptionLoadError }}
                  <template #append>
                    <v-btn variant="text" color="error" :disabled="mailSubscriptionsLoading"
                      @click="loadMailSubscriptions">
                      重新加载
                    </v-btn>
                  </template>
                </v-alert>

                <v-alert v-if="!outlookSubscriptionLoadError && (!outlookAuthorized || outlookNeedsReauthorization)"
                  type="warning" variant="tonal"
                density="comfortable" class="outlook-subscription-alert">
                  <template #title>需要授权 Outlook</template>
                  请先完成或更新 Outlook 授权，才能开启新邮件通知。
                  <template #append>
                    <v-btn variant="text" color="warning" :disabled="outlookSubscriptionUpdating"
                      @click="goToOutlookAuthorization">
                      前往应用授权
                    </v-btn>
                  </template>
                </v-alert>

                <v-alert v-if="outlookSubscriptionActionError" type="error" variant="tonal" density="comfortable"
                  class="outlook-subscription-alert" role="alert">
                  {{ outlookSubscriptionActionError }}
                </v-alert>

                <v-alert v-if="outlookSubscription?.status === 'error'" type="error" variant="tonal"
                  density="comfortable" class="outlook-subscription-alert">
                  Outlook 邮件检查当前异常。你可以稍后重试，或重新授权 Outlook 后再次开启。
                </v-alert>

                <article v-if="outlookSubscription" class="outlook-subscription-card"
                  aria-label="Outlook 新邮件通知设置">
                  <div class="outlook-subscription-heading">
                    <div>
                      <div class="outlook-subscription-title">
                        <h3>接收新邮件通知</h3>
                        <v-chip :color="outlookStatusPresentation.color" variant="tonal" size="small"
                          :prepend-icon="outlookStatusPresentation.icon">
                          {{ outlookStatusPresentation.label }}
                        </v-chip>
                      </div>
                      <p>每 10 分钟检查 Outlook Inbox 中的新邮件，不会更改或删除邮件。</p>
                    </div>
                    <v-switch :model-value="outlookSubscription.enabled" color="secondary"
                      hide-details inset :loading="outlookSubscriptionUpdating"
                      :disabled="outlookSubscriptionToggleDisabled" aria-label="接收 Outlook 新邮件通知"
                      @update:model-value="updateOutlookSubscription" />
                  </div>

                  <v-divider />

                  <dl class="outlook-subscription-meta">
                    <div>
                      <dt>Outlook 授权</dt>
                      <dd>
                        <v-icon :icon="outlookAuthorized ? 'mdi-check-circle-outline' : 'mdi-link-off'"
                          :color="outlookAuthorized ? 'success' : 'warning'" size="18" />
                        {{ outlookAuthorized ? '已连接' : '未连接或授权已失效' }}
                      </dd>
                    </div>
                    <div>
                      <dt>绑定 Agent</dt>
                      <dd>{{ outlookSubscription.agentId || currentConversation?.display_name || '当前 Agent' }}</dd>
                    </div>
                    <div>
                      <dt>最近检查</dt>
                      <dd>{{ formatSubscriptionTime(outlookSubscription.lastPolledAt) }}</dd>
                    </div>
                    <div>
                      <dt>检查间隔</dt>
                      <dd>{{ outlookSubscription.pollIntervalMinutes }} 分钟</dd>
                    </div>
                  </dl>
                </article>

                <v-alert v-if="outlookSubscription && !outlookSubscription.enabled && !currentConversation?.thread_id"
                  type="info" variant="tonal" density="comfortable" class="outlook-subscription-alert">
                  开启前，请先返回聊天并向当前 Agent 发送一条消息以创建会话。
                </v-alert>

                <p v-if="outlookSubscription?.enabled && outlookSubscription.agentId !== currentConversation?.name"
                  class="outlook-subscription-note">
                  当前订阅绑定到 {{ outlookSubscription.agentId }}。如需绑定当前 Agent，请先关闭订阅，再从目标 Agent 的设置中重新开启。
                </p>
              </section>

              <section class="mail-subscription-section" aria-labelledby="imap-subscription-heading">
                <div class="mail-subscription-section-heading">
                  <div>
                    <h3 id="imap-subscription-heading">IMAP 邮箱</h3>
                    <p>每 10 分钟检查一次 Inbox；首次开启不会提醒历史邮件。</p>
                  </div>
                  <v-btn variant="tonal" color="secondary" prepend-icon="mdi-cog-outline"
                    :disabled="imapSubscriptionUpdating" @click="goToImapConfig()">
                    管理邮箱
                  </v-btn>
                </div>

                <v-alert v-if="imapSubscriptionsLoadError" type="error" variant="tonal" density="comfortable"
                  class="outlook-subscription-alert" role="alert">
                  {{ imapSubscriptionsLoadError }}
                  <template #append>
                    <v-btn variant="text" color="error" :disabled="mailSubscriptionsLoading"
                      @click="loadMailSubscriptions">
                      重新加载
                    </v-btn>
                  </template>
                </v-alert>

                <div v-if="!imapSubscriptionsLoadError && !mailSubscriptionConfigs.length"
                  class="email-config-state mail-subscription-empty" role="status">
                  <v-icon icon="mdi-email-plus-outline" color="secondary" size="38" />
                  <h3>还没有 IMAP 邮箱</h3>
                  <p>先添加一个邮箱配置，再开启新邮件订阅。</p>
                  <v-btn color="primary" prepend-icon="mdi-plus" @click="goToImapConfig()">添加邮箱</v-btn>
                </div>

                <article v-for="config in mailSubscriptionConfigs" :key="config.id"
                  class="outlook-subscription-card imap-subscription-card"
                  :aria-label="`${mailConfigLabel(config)} 新邮件通知设置`">
                  <v-alert v-if="imapSubscriptionStates[config.id]?.error" type="error" variant="tonal"
                    density="comfortable" class="imap-subscription-card-alert" role="alert">
                    {{ imapSubscriptionStates[config.id]?.error }}
                    <template #append>
                      <v-btn variant="text" color="error" :loading="imapSubscriptionStates[config.id]?.updating"
                        @click="reloadImapSubscription(config.id)">重试</v-btn>
                    </template>
                  </v-alert>

                  <div class="outlook-subscription-heading">
                    <div>
                      <div class="outlook-subscription-title">
                        <h3>{{ mailConfigLabel(config) }}</h3>
                        <v-chip :color="imapStatusPresentation(config.id).color" variant="tonal" size="small"
                          :prepend-icon="imapStatusPresentation(config.id).icon">
                          {{ imapStatusPresentation(config.id).label }}
                        </v-chip>
                      </div>
                      <p>{{ config.username }} · {{ formatMailConfigEndpoint(config) }}</p>
                    </div>
                    <v-switch :model-value="imapSubscriptionStates[config.id]?.subscription?.enabled ?? false"
                      color="secondary" hide-details inset
                      :loading="imapSubscriptionStates[config.id]?.updating"
                      :disabled="imapSubscriptionToggleDisabled(config.id)"
                      :aria-label="`${mailConfigLabel(config)} 接收新邮件通知`"
                      @update:model-value="updateImapSubscription(config.id, $event)" />
                  </div>

                  <v-divider />

                  <dl class="outlook-subscription-meta">
                    <div>
                      <dt>绑定 Agent</dt>
                      <dd>{{ imapSubscriptionStates[config.id]?.subscription?.agentId || currentConversation?.display_name || '当前 Agent' }}</dd>
                    </div>
                    <div>
                      <dt>最近检查</dt>
                      <dd>{{ formatSubscriptionTime(imapSubscriptionStates[config.id]?.subscription?.lastPolledAt) }}</dd>
                    </div>
                    <div>
                      <dt>检查间隔</dt>
                      <dd>{{ imapSubscriptionStates[config.id]?.subscription?.pollIntervalMinutes ?? 10 }} 分钟</dd>
                    </div>
                  </dl>

                  <v-alert v-if="imapSubscriptionStates[config.id]?.subscription?.status === 'error'" type="error"
                    variant="tonal" density="comfortable" class="imap-subscription-card-alert">
                    最近一次检查失败，系统将在下一周期重试。你也可以先测试邮箱连接。
                    <template #append>
                      <v-btn variant="text" color="error" :disabled="imapSubscriptionUpdating"
                        @click="goToImapConfig(config.id)">检查配置</v-btn>
                    </template>
                  </v-alert>

                  <v-alert v-if="imapSubscriptionStates[config.id]?.subscription?.status === 'reauthorization_required'"
                    type="warning" variant="tonal" density="comfortable" class="imap-subscription-card-alert">
                    邮箱用户名、密码或授权码已失效，请更新邮箱配置后重新开启订阅。
                    <template #append>
                      <v-btn variant="text" color="warning" :disabled="imapSubscriptionUpdating"
                        @click="goToImapConfig(config.id)">更新配置</v-btn>
                    </template>
                  </v-alert>

                  <p v-if="imapSubscriptionStates[config.id]?.subscription?.enabled
                    && imapSubscriptionStates[config.id]?.subscription?.agentId !== currentConversation?.name"
                    class="outlook-subscription-note imap-subscription-note">
                    当前订阅绑定到 {{ imapSubscriptionStates[config.id]?.subscription?.agentId }}。如需绑定当前 Agent，请先关闭订阅，再从目标 Agent 的设置中重新开启。
                  </p>
                </article>
              </section>
            </div>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>
    <v-dialog v-model="mailDiscardDialogOpen" persistent max-width="440">
      <v-card>
        <v-card-title>放弃未保存的修改？</v-card-title>
        <v-card-text>当前邮箱配置有尚未保存的修改。继续后，这些修改将会丢失。</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="mailConfigBusy" @click="cancelMailDiscard">继续编辑</v-btn>
          <v-btn color="error" variant="tonal" :disabled="mailConfigBusy" @click="confirmMailDiscard">放弃修改</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="oauthRevokeDialogOpen" :persistent="oauthRevokingAppKey !== null" max-width="440">
      <v-card>
        <v-card-title>取消第三方服务授权</v-card-title>
        <v-card-text>
          确认取消“{{ oauthRevokeTarget?.displayName }}”的授权吗？取消后，对话将无法继续使用该服务的能力。
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="oauthRevokingAppKey !== null" @click="closeOAuthRevokeDialog">保留授权</v-btn>
          <v-btn color="error" :loading="oauthRevokingAppKey !== null" :disabled="oauthRevokingAppKey !== null"
            @click="revokeOAuthAuthorization">
            取消授权
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-snackbar v-model="snackbar.show" :timeout="snackbar.timeout" class="site-snackbar" location="bottom">
      <span role="alert"><v-icon icon="mdi-alert-circle-outline" size="18" /> {{ snackbar.text }}</span>
      <template #actions><v-btn variant="text" @click="snackbar.show = false">关闭</v-btn></template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { useCommonApi } from '@/api/common'
import { MAX_CHAT_IMAGE_BYTES, prepareClipboardImage } from '@/utils/chat-clipboard-image'
import { chatMediaAutoOpenUrl } from '@/utils/chat-media'
import type { TourMediaPresentationItem, VenuePresentationItem } from '@/api/chat'
import { isApiError, useAccountApi, useChatApi, useMailApi, useOAuthApi, type ActiveRunDTO, type AiUserProfileDTO, type ChatRunStreamEvent, type ConversationDTO, type CreateImapConfigReq, type ImapConfigDTO, type ImapSubscriptionData, type ImapSubscriptionStatus, type MailAccountDTO, type MailEndpointDTO, type MessageDTO, type MessageSourceDTO, type OAuthServiceDTO, type OutlookSubscriptionData, type OutlookSubscriptionStatus, type UpdateImapConfigReq } from '@/api'
import { useAppStore } from '@/stores/app'
import { useNotificationStore } from '@/stores/notifications'
import { useDisplay } from 'vuetify'
import DOMPurify from 'isomorphic-dompurify'
import MarkdownIt from 'markdown-it'

useSeoMeta({ title: '聊天 · Ivan1105' })
const { chatApi } = useChatApi()
const { commonApi } = useCommonApi()
const { accountApi } = useAccountApi()
const { mailApi } = useMailApi()
const { oauthApi } = useOAuthApi()
const appStore = useAppStore()
const notificationStore = useNotificationStore()
const route = useRoute()
const router = useRouter()
const { clearUnread, setActiveThread } = useNotificationCenter()
const { mobile } = useDisplay()
const { assetUrl } = useAssetUrl()
type ToolCallStatus = 'running' | 'success' | 'error'
type MailField = 'displayName' | 'endpoint' | 'username' | 'password'
type MailEditorMode = 'none' | 'create' | 'edit'
type ServiceConnectionTab = 'oauth' | 'email' | 'subscriptions'
type ChatSettingsPage = 'emotion' | 'profile' | 'services' | 'proactive'
interface OutlookStatusPresentation {
  label: string
  color: 'success' | 'secondary' | 'warning' | 'error' | undefined
  icon: string
}
interface ImapSubscriptionState {
  subscription: ImapSubscriptionData | null
  updating: boolean
  error: string
}
interface MailConfigForm {
  displayName: string
  endpointKey: string
  username: string
  password: string
}
interface AiProfileForm {
  nickname: string
  cityname: string
  timezone: string
  birthday: string
}
interface MailEndpointOption {
  key: string
  title: string
  subtitle: string
  endpoint: MailEndpointDTO
}
interface ToolCallState {
  id: string
  name: string
  status: ToolCallStatus
}
type Message = Omit<MessageDTO, 'id' | 'role' | 'sources' | 'presentations'> & {
  presentations?: MessageDTO['presentations']
  key: string
  id?: string
  role: MessageDTO['role'] | 'stream-error'
  sources?: MessageSourceDTO[]
  loading?: boolean
  toolCalls?: ToolCallState[]
}
const normalizeMessageSource = (source: MessageSourceDTO): MessageSourceDTO | null => {
  if (!source.id?.trim() || !source.title?.trim() || !source.url?.trim()) return null
  try {
    const url = new URL(source.url)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return {
      id: source.id.trim(),
      title: source.title.trim(),
      url: url.href,
    }
  } catch {
    return null
  }
}
const normalizeMessageSources = (sources: MessageSourceDTO[] | undefined): MessageSourceDTO[] => {
  const normalized: MessageSourceDTO[] = []
  const seen = new Set<string>()
  for (const source of sources ?? []) {
    const validSource = normalizeMessageSource(source)
    if (!validSource) continue
    if (seen.has(validSource.url)) continue
    seen.add(validSource.url)
    normalized.push(validSource)
  }
  return normalized
}
const sourceHostname = (url: string) => {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}
const venueMapRequests = new Map<number, Promise<string>>()
const loadVenueMap = (venueId: number): Promise<string> => {
  const existing = venueMapRequests.get(venueId)
  if (existing) return existing
  const request = chatApi.getVenueMapImage(venueId).catch((error: unknown) => {
    venueMapRequests.delete(venueId)
    throw error
  })
  venueMapRequests.set(venueId, request)
  return request
}
const toHistoryMessage = (message: MessageDTO | ActiveRunDTO['user_message']): Message => ({
  ...message,
  presentations: 'presentations' in message ? message.presentations : [],
  sources: 'sources' in message ? normalizeMessageSources(message.sources) : [],
  key: `history:${message.id}`,
})
const markdown = new MarkdownIt({ html: false, linkify: true, breaks: true })
const renderedMessageCache = new WeakMap<Message, { content: string, html: string }>()
const renderAssistantMessage = (message: Message) => {
  const cached = renderedMessageCache.get(message)
  if (cached?.content === message.content) return cached.html
  const html = DOMPurify.sanitize(markdown.render(message.content))
  renderedMessageCache.set(message, { content: message.content, html })
  return html
}

const conversations = ref<ConversationDTO[]>([])
const currentConversationId = ref('')
const currentMessages = ref<Message[]>([])
type DisplayedMessage = Message & {
  venueCard?: { venue: VenuePresentationItem; tourName: string }
  mediaCard?: { media: TourMediaPresentationItem; tourName: string }
}
const displayedMessages = computed(() => currentMessages.value.flatMap<DisplayedMessage>(message => {
  if (!message.presentations?.length) return [message]
  const seenMedia = new Set<number>()
  const cards = message.presentations.flatMap<DisplayedMessage>(presentation => {
    const base = { role: 'assistant', content: '', createdAt: message.createdAt } as const
    const tourName = presentation.tour.name
    if (presentation.kind === 'tour_location') {
      return presentation.venues.map(venue => ({
        ...base, key: `${message.key}:venue-map:${presentation.tour.tour_id}:${venue.venue_id}`, venueCard: { venue, tourName },
      }))
    }
    return presentation.media.flatMap(media => {
      if (seenMedia.has(media.media_id)) return []
      seenMedia.add(media.media_id)
      return [{ ...base, key: `${message.key}:tour-media:${media.media_id}`, mediaCard: { media, tourName } }]
    })
  })
  if (cards.length && !message.content.trim() && !message.toolCalls?.length && !message.sources?.length) return cards
  return [message, ...cards]
}))
const imagePreview = shallowRef<{
  urls: string[]
  thumbnails: HTMLImageElement[]
  index: number
  trigger: HTMLButtonElement
} | null>(null)

function openImagePreview(attachments: NonNullable<Message['attachments']>, index: number, event: MouseEvent) {
  if (!(event.currentTarget instanceof HTMLButtonElement)) return
  const trigger = event.currentTarget
  const thumbnails = Array.from(trigger.parentElement?.querySelectorAll<HTMLImageElement>('button > img') ?? [])
  imagePreview.value = { urls: attachments.map(({ url }) => url), thumbnails, index, trigger }
}

function finishImagePreview() {
  imagePreview.value?.trigger.focus({ preventScroll: true })
  imagePreview.value = null
}

const inputMessage = ref('')
const imageInput = ref<HTMLInputElement | null>(null)
const MAX_CHAT_IMAGES = 4
interface ChatImageDraft {
  id: string
  file: File
  fromClipboard: boolean
  previewUrl: string
  status: 'uploading' | 'uploaded' | 'failed'
  url?: string
  error?: string
}
const imageDrafts = reactive(new Map<string, ChatImageDraft[]>())
const selectedImages = computed(() => imageDrafts.get(currentConversationId.value) ?? [])
const submittingMessage = ref(false)
const messagesAreaRef = ref<HTMLElement | null>(null)
let followingLatestMessages = true
const loading = ref(false)
const conversationsLoading = ref(true)
const conversationsError = ref('')
const messagesError = ref('')
const authRequired = ref(false)
const authErrorMessage = '需要登录，或登录状态已失效，请重新登录。'
const sending = ref(false)
const loadingMore = ref(false)
const historyLoadError = ref(false)
const messagesPage = ref(0)
const messagesHasMore = ref(false)
const messagesTotal = ref(0)
const activeRunId = ref<string | null>(null)
const creatingThread = ref(false)
const clearContextDialogOpen = ref(false)
const serviceConnectionsDialogOpen = computed(() => route.query.settings === 'services')
const serviceConnectionTab = shallowRef<ServiceConnectionTab>('oauth')
const oauthServices = ref<OAuthServiceDTO[]>([])
const oauthServicesLoading = ref(false)
const oauthServicesError = ref('')
const oauthAuthorizingAppKey = ref<string | null>(null)
const oauthRevokingAppKey = ref<string | null>(null)
const oauthRevokeDialogOpen = ref(false)
const oauthRevokeTarget = ref<OAuthServiceDTO | null>(null)
const oauthRefreshOnFocus = ref(false)
const outlookAccount = ref<MailAccountDTO | null>(null)
const outlookSubscription = ref<OutlookSubscriptionData | null>(null)
const outlookSubscriptionUpdating = ref(false)
const outlookSubscriptionLoadError = ref('')
const outlookSubscriptionActionError = ref('')
const mailSubscriptionsLoading = ref(false)
const mailSubscriptionConfigs = ref<ImapConfigDTO[]>([])
const imapSubscriptionStates = ref<Record<number, ImapSubscriptionState>>({})
const imapSubscriptionsLoadError = ref('')
const pendingMailConfigSelectionId = ref<number | null>(null)
const mailConfigs = ref<ImapConfigDTO[]>([])
const selectedMailConfigId = ref<number | null>(null)
const mailEditorMode = ref<MailEditorMode>('none')
const mailMobileEditorOpen = ref(false)
const mailDiscardDialogOpen = ref(false)
const mailEndpoints = ref<MailEndpointDTO[]>([])
const mailConfigLoading = ref(false)
const mailConfigSaving = ref(false)
const mailConnectionTesting = ref(false)
const mailConfigLoadError = ref('')
const mailConfigSaveError = ref('')
const mailConfigSuccess = ref('')
const mailPasswordVisible = ref(false)
const mailForm = reactive<MailConfigForm>({
  displayName: '',
  endpointKey: '',
  username: '',
  password: '',
})
const mailTouched = reactive<Record<MailField, boolean>>({
  displayName: false,
  endpoint: false,
  username: false,
  password: false,
})
const settingsMenuOpen = ref(false)
const aiProfileDialogOpen = computed(() => route.query.settings === 'profile')
let aiProfileLoadVersion = 0
const aiProfileLoading = ref(false)
const aiProfileSaving = ref(false)
const aiProfileError = ref('')
const aiProfileSaveError = ref('')
const aiProfileSuccess = ref(false)
const aiProfileForm = reactive<AiProfileForm>({ nickname: '', cityname: '', timezone: '', birthday: '' })
const drawerOpen = ref(false)
const snackbar = reactive({ show: false, text: '', timeout: 6000 })
const showError = (text: string) => {
  snackbar.text = text
  snackbar.show = true
}
const mailEndpointKey = (endpoint: Pick<MailEndpointDTO, 'host' | 'port' | 'secure'>) => {
  return `${endpoint.host}\u0000${endpoint.port}\u0000${endpoint.secure ? '1' : '0'}`
}
const currentConversation = computed(() => conversations.value.find(c => c.name === currentConversationId.value))
const mailEndpointOptions = computed<MailEndpointOption[]>(() => mailEndpoints.value.map(endpoint => ({
  key: mailEndpointKey(endpoint),
  title: endpoint.host,
  subtitle: `${endpoint.port} · ${endpoint.secure ? 'TLS' : '非 TLS'}`,
  endpoint,
})))
const defaultNewMailEndpointKey = computed(() => {
  return mailEndpointOptions.value.length === 1 ? (mailEndpointOptions.value[0]?.key ?? '') : ''
})
const selectedMailEndpoint = computed(() => {
  return mailEndpointOptions.value.find(option => option.key === mailForm.endpointKey)?.endpoint ?? null
})
const selectedMailEndpointHost = computed(() => selectedMailEndpoint.value?.host ?? '')
const selectedMailEndpointMeta = computed(() => {
  const endpoint = selectedMailEndpoint.value
  return endpoint ? `${endpoint.port} · ${endpoint.secure ? 'TLS' : '非 TLS'}` : ''
})
const activeMailConfig = computed(() => {
  if (mailEditorMode.value !== 'edit' || selectedMailConfigId.value === null) return null
  return mailConfigs.value.find(config => config.id === selectedMailConfigId.value) ?? null
})
const normalizedMailDisplayName = computed(() => mailForm.displayName.trim())
const normalizedMailUsername = computed(() => mailForm.username.trim())
const unicodeLength = (value: string) => Array.from(value).length
const mailPasswordBytes = computed(() => new TextEncoder().encode(mailForm.password).byteLength)
const mailValidationErrors = computed<Record<MailField, string | null>>(() => ({
  displayName: unicodeLength(normalizedMailDisplayName.value) > 128 ? '显示名称不能超过 128 个字符。' : null,
  endpoint: selectedMailEndpoint.value ? null : '请选择邮箱服务器。',
  username: !normalizedMailUsername.value
    ? '请输入邮箱用户名。'
    : unicodeLength(normalizedMailUsername.value) > 320 ? '邮箱用户名不能超过 320 个字符。' : null,
  password: mailEditorMode.value === 'create' && mailForm.password.length === 0
    ? '创建配置时必须填写邮箱密码。'
    : mailPasswordBytes.value > 4096 ? '邮箱密码不能超过 4096 个 UTF-8 字节。' : null,
}))
const mailFormDirty = computed(() => {
  if (mailEditorMode.value === 'none') return false
  if (mailEditorMode.value === 'create') {
    return Boolean(normalizedMailDisplayName.value
      || mailForm.endpointKey !== defaultNewMailEndpointKey.value
      || normalizedMailUsername.value
      || mailForm.password)
  }
  const config = activeMailConfig.value
  if (!config) return false
  const endpoint = selectedMailEndpoint.value
  return !endpoint
    || normalizedMailDisplayName.value !== (config.displayName?.trim() ?? '')
    || endpoint.host !== config.host
    || endpoint.port !== config.port
    || endpoint.secure !== config.secure
    || normalizedMailUsername.value !== config.username
    || mailForm.password.length > 0
})
const mailConfigBusy = computed(() => mailConfigSaving.value || mailConnectionTesting.value)
const mailFormValid = computed(() => Object.values(mailValidationErrors.value).every(error => !error))
const canSaveMailConfig = computed(() => !mailConfigLoading.value
  && !mailConfigBusy.value
  && mailFormDirty.value
  && mailFormValid.value)
const mailConfigUpdatedAt = computed(() => {
  if (!activeMailConfig.value?.updatedAt) return '未知时间'
  const date = new Date(activeMailConfig.value.updatedAt)
  if (Number.isNaN(date.getTime())) return activeMailConfig.value.updatedAt
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
})
const busy = computed(() => authRequired.value || sending.value || creatingThread.value || loading.value || conversationsLoading.value)
const canSendMessage = computed(() => !busy.value && !submittingMessage.value
  && Boolean(inputMessage.value.trim() || selectedImages.value.length)
  && selectedImages.value.every(image => image.status === 'uploaded'))
const oauthActionPending = computed(() => oauthAuthorizingAppKey.value !== null || oauthRevokingAppKey.value !== null)
const outlookAuthorized = computed(() => outlookAccount.value?.status === 'available')
const outlookNeedsReauthorization = computed(() => outlookSubscription.value?.status === 'reauthorization_required')
const outlookStatusPresentation = computed<OutlookStatusPresentation>(() => {
  const presentations: Record<OutlookSubscriptionStatus, OutlookStatusPresentation> = {
    active: { label: '已开启', color: 'success', icon: 'mdi-check-circle-outline' },
    reauthorization_required: { label: '需要重新授权', color: 'warning', icon: 'mdi-alert-outline' },
    disabled: { label: '已关闭', color: undefined, icon: 'mdi-bell-off-outline' },
    error: { label: '检查异常', color: 'error', icon: 'mdi-alert-circle-outline' },
  }
  return outlookSubscription.value
    ? presentations[outlookSubscription.value.status]
    : presentations.disabled
})
const outlookSubscriptionToggleDisabled = computed(() => {
  if (outlookSubscriptionUpdating.value || !outlookSubscription.value) return true
  if (outlookSubscription.value.enabled) return false
  return !outlookAuthorized.value || outlookNeedsReauthorization.value || !currentConversation.value?.thread_id
})
const imapStatusPresentation = (configId: number): OutlookStatusPresentation => {
  const state = imapSubscriptionStates.value[configId]
  if (state?.error && !state.subscription) {
    return { label: '加载失败', color: 'error', icon: 'mdi-alert-circle-outline' }
  }
  const presentations: Record<ImapSubscriptionStatus, OutlookStatusPresentation> = {
    active: { label: '已开启', color: 'success', icon: 'mdi-check-circle-outline' },
    disabled: { label: '已关闭', color: undefined, icon: 'mdi-bell-off-outline' },
    error: { label: '检查异常', color: 'error', icon: 'mdi-alert-circle-outline' },
    reauthorization_required: { label: '需要更新凭据', color: 'warning', icon: 'mdi-alert-outline' },
  }
  const status = state?.subscription?.status ?? 'disabled'
  return presentations[status]
}
const imapSubscriptionToggleDisabled = (configId: number) => {
  const state = imapSubscriptionStates.value[configId]
  if (!state?.subscription || state.updating) return true
  if (state.subscription.enabled) return false
  return state.subscription.status === 'reauthorization_required' || !currentConversation.value?.thread_id
}
const imapSubscriptionUpdating = computed(() => Object.values(imapSubscriptionStates.value)
  .some(state => state.updating))
const serviceConnectionsBusy = computed(() => mailConfigBusy.value
  || oauthActionPending.value
  || outlookSubscriptionUpdating.value
  || imapSubscriptionUpdating.value)
const conversationSelectionDisabled = computed(() => authRequired.value || submittingMessage.value || creatingThread.value || loading.value || conversationsLoading.value)
const historyLoaderLabel = computed(() => `加载更早的消息，当前已显示 ${currentMessages.value.length} 条，共 ${messagesTotal.value} 条`)
const MESSAGES_PAGE_SIZE = 20
let messagesLoadVersion = 0
let streamVersion = 0
let mailConfigLoadVersion = 0
let oauthServicesLoadVersion = 0
let outlookSubscriptionLoadVersion = 0
let pendingMailAction: (() => void) | null = null
let streamAbortController: AbortController | null = null
let pendingNotificationRefresh: string | null = null
const activeStreamMessageKeys = new Set<string>()
watch(mobile, value => {
  if (!value) drawerOpen.value = false
})

const formatTime = (value: string) => {
  const date = new Date(value)
  const now = new Date()
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  if (date.toDateString() === now.toDateString()) return `${hh}:${mm}`
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${hh}:${mm}`
}
const formatSubscriptionTime = (value: string | null | undefined) => {
  if (!value) return '尚未检查'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
const formatOAuthExpiresAt = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
const scrollToBottom = () => {
  followingLatestMessages = true
  if (messagesAreaRef.value) messagesAreaRef.value.scrollTop = messagesAreaRef.value.scrollHeight
}
const onMessagesScroll = () => {
  const area = messagesAreaRef.value
  if (area) followingLatestMessages = area.scrollHeight - area.clientHeight - area.scrollTop <= 2
}
const onMessageImageSettled = (event: Event) => {
  // Markdown images load after nextTick and can increase the message list's height.
  if (event.target instanceof HTMLImageElement && followingLatestMessages && !loadingMore.value) {
    scrollToBottom()
  }
}
const toolCallLabel = (toolCall: ToolCallState) => {
  if (toolCall.status === 'running') return `开始工具调用【${toolCall.name}】`
  return `工具请求${toolCall.status === 'success' ? '成功' : '失败'}【${toolCall.name}】`
}
const removeCompletedToolCall = (event: AnimationEvent, messageKey: string, toolCallId: string, status: ToolCallStatus) => {
  if (event.target !== event.currentTarget) return
  if (status === 'running') return
  const message = currentMessages.value.find(item => item.key === messageKey)
  const toolCall = message?.toolCalls?.find(item => item.id === toolCallId)
  if (!message || !toolCall || toolCall.status !== status) return
  message.toolCalls = message.toolCalls?.filter(item => item.id !== toolCallId)
}
const stopActiveStream = () => {
  streamVersion += 1
  streamAbortController?.abort()
  streamAbortController = null
  for (const messageKey of activeStreamMessageKeys) {
    const message = currentMessages.value.find(item => item.key === messageKey)
    if (message) {
      message.loading = false
      message.toolCalls = []
    }
  }
  activeStreamMessageKeys.clear()
  activeRunId.value = null
  sending.value = false
}
const resetMessagesPagination = () => {
  messagesLoadVersion += 1
  messagesPage.value = 0
  messagesHasMore.value = false
  messagesTotal.value = 0
  loadingMore.value = false
  historyLoadError.value = false
}
const handleUnauthorized = (error: unknown) => {
  if (!isApiError(error) || error.status !== 401) return false
  appStore.clearAuth()
  authRequired.value = true
  conversationsError.value = ''
  messagesError.value = ''
  return true
}

const resetMailTouched = () => {
  mailTouched.displayName = false
  mailTouched.endpoint = false
  mailTouched.username = false
  mailTouched.password = false
}

const mailConfigLabel = (config: ImapConfigDTO) => config.displayName?.trim() || config.username

const formatMailConfigEndpoint = (config: Pick<ImapConfigDTO, 'host' | 'port' | 'secure'>) => {
  return `${config.host}:${config.port} · ${config.secure ? 'TLS' : '非 TLS'}`
}

const applyMailConfig = (config: ImapConfigDTO) => {
  selectedMailConfigId.value = config.id
  mailEditorMode.value = 'edit'
  const configKey = mailEndpointKey(config)
  const matchesConfig = mailEndpointOptions.value.some(option => option.key === configKey)
  mailForm.displayName = config.displayName ?? ''
  mailForm.endpointKey = matchesConfig ? configKey : ''
  mailForm.username = config.username
  mailForm.password = ''
  mailPasswordVisible.value = false
  resetMailTouched()
}

const applyNewMailConfig = () => {
  mailEditorMode.value = 'create'
  mailForm.displayName = ''
  mailForm.endpointKey = defaultNewMailEndpointKey.value
  mailForm.username = ''
  mailForm.password = ''
  mailPasswordVisible.value = false
  resetMailTouched()
}

const resetMailEditor = () => {
  mailEditorMode.value = 'none'
  selectedMailConfigId.value = null
  mailMobileEditorOpen.value = false
  mailForm.displayName = ''
  mailForm.endpointKey = ''
  mailForm.username = ''
  mailForm.password = ''
  mailPasswordVisible.value = false
  resetMailTouched()
}

const mailFieldMessages = (field: MailField) => {
  const message = mailValidationErrors.value[field]
  return mailTouched[field] && message ? [message] : []
}

const touchAllMailFields = () => {
  mailTouched.displayName = true
  mailTouched.endpoint = true
  mailTouched.username = true
  mailTouched.password = true
}

const runAfterMailDiscard = (action: () => void) => {
  if (!mailFormDirty.value) {
    action()
    return
  }
  pendingMailAction = action
  mailDiscardDialogOpen.value = true
}

const cancelMailDiscard = () => {
  mailDiscardDialogOpen.value = false
  pendingMailAction = null
}

const confirmMailDiscard = () => {
  const action = pendingMailAction
  mailDiscardDialogOpen.value = false
  pendingMailAction = null
  action?.()
}

const requestSelectMailConfig = (id: number) => {
  if (mailEditorMode.value === 'edit' && selectedMailConfigId.value === id) {
    mailMobileEditorOpen.value = true
    return
  }
  runAfterMailDiscard(() => {
    const config = mailConfigs.value.find(item => item.id === id)
    if (!config) return
    applyMailConfig(config)
    mailMobileEditorOpen.value = true
    mailConfigSaveError.value = ''
    mailConfigSuccess.value = ''
  })
}

const requestCreateMailConfig = () => {
  if (mailEditorMode.value === 'create') {
    mailMobileEditorOpen.value = true
    return
  }
  runAfterMailDiscard(() => {
    applyNewMailConfig()
    mailMobileEditorOpen.value = true
    mailConfigSaveError.value = ''
    mailConfigSuccess.value = ''
  })
}

const showMailList = () => {
  const config = activeMailConfig.value
  if (config) applyMailConfig(config)
  else if (selectedMailConfigId.value !== null) {
    const previousConfig = mailConfigs.value.find(item => item.id === selectedMailConfigId.value)
    if (previousConfig) applyMailConfig(previousConfig)
    else resetMailEditor()
  } else {
    resetMailEditor()
  }
  mailMobileEditorOpen.value = false
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''
}

const requestMailListView = () => runAfterMailDiscard(showMailList)

const cancelMailEditing = () => {
  if (mobile.value) {
    requestMailListView()
    return
  }
  const config = activeMailConfig.value
  if (config) {
    applyMailConfig(config)
    mailConfigSaveError.value = ''
    mailConfigSuccess.value = ''
    return
  }
  const previousConfig = selectedMailConfigId.value === null
    ? undefined
    : mailConfigs.value.find(item => item.id === selectedMailConfigId.value)
  if (previousConfig) applyMailConfig(previousConfig)
  else resetMailEditor()
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''
}

const loadMailConfig = async () => {
  const loadVersion = ++mailConfigLoadVersion
  mailConfigLoading.value = true
  mailConfigLoadError.value = ''
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''

  try {
    const [configs, endpoints] = await Promise.all([
      mailApi.getImapConfigs(),
      mailApi.getEndpoints(),
    ])
    if (loadVersion !== mailConfigLoadVersion
      || !serviceConnectionsDialogOpen.value
      || serviceConnectionTab.value !== 'email') return
    mailEndpoints.value = endpoints
    mailConfigs.value = configs
    const requestedConfig = pendingMailConfigSelectionId.value === null
      ? undefined
      : configs.find(config => config.id === pendingMailConfigSelectionId.value)
    pendingMailConfigSelectionId.value = null
    if (requestedConfig ?? configs[0]) applyMailConfig(requestedConfig ?? configs[0]!)
    else resetMailEditor()
    mailMobileEditorOpen.value = false
  } catch (error) {
    if (loadVersion !== mailConfigLoadVersion) return
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    mailConfigLoadError.value = isApiError(error) ? error.message : '邮箱配置或服务器列表加载失败，请稍后重试。'
  } finally {
    if (loadVersion === mailConfigLoadVersion) mailConfigLoading.value = false
  }
}

const loadOAuthServices = async () => {
  const loadVersion = ++oauthServicesLoadVersion
  oauthServicesLoading.value = true
  oauthServicesError.value = ''
  oauthServices.value = []

  try {
    const services = await oauthApi.getServices()
    if (loadVersion !== oauthServicesLoadVersion
      || !serviceConnectionsDialogOpen.value
      || serviceConnectionTab.value !== 'oauth') return
    oauthServices.value = services
  } catch (error) {
    if (loadVersion !== oauthServicesLoadVersion) return
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    oauthServicesError.value = isApiError(error) ? error.message : '第三方服务列表加载失败，请稍后重试。'
  } finally {
    if (loadVersion === oauthServicesLoadVersion) oauthServicesLoading.value = false
  }
}

const loadMailSubscriptions = async () => {
  const loadVersion = ++outlookSubscriptionLoadVersion
  mailSubscriptionsLoading.value = true
  outlookSubscriptionLoadError.value = ''
  outlookSubscriptionActionError.value = ''
  imapSubscriptionsLoadError.value = ''
  outlookAccount.value = null
  outlookSubscription.value = null
  mailSubscriptionConfigs.value = []
  imapSubscriptionStates.value = {}

  try {
    const [accountsResult, outlookResult, configsResult] = await Promise.allSettled([
      mailApi.getAccounts(),
      mailApi.getOutlookSubscription(),
      mailApi.getImapConfigs(),
    ])
    if (loadVersion !== outlookSubscriptionLoadVersion
      || !serviceConnectionsDialogOpen.value
      || serviceConnectionTab.value !== 'subscriptions') return

    const rejected = [accountsResult, outlookResult, configsResult]
      .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    const unauthorized = rejected.find(result => handleUnauthorized(result.reason))
    if (unauthorized) {
      performCloseServiceConnectionsDialog()
      return
    }

    const outlookErrors: string[] = []
    if (accountsResult.status === 'fulfilled') {
      outlookAccount.value = accountsResult.value.find(account => account.id === 'oauth:outlook') ?? null
    } else {
      outlookErrors.push(isApiError(accountsResult.reason)
        ? accountsResult.reason.message
        : 'Outlook 授权状态加载失败')
    }
    if (outlookResult.status === 'fulfilled') {
      outlookSubscription.value = outlookResult.value
    } else {
      outlookErrors.push(isApiError(outlookResult.reason)
        ? outlookResult.reason.message
        : 'Outlook 订阅状态加载失败')
    }
    outlookSubscriptionLoadError.value = outlookErrors.length
      ? `${outlookErrors.join('；')}。`
      : ''

    if (configsResult.status === 'rejected') {
      imapSubscriptionsLoadError.value = isApiError(configsResult.reason)
        ? configsResult.reason.message
        : 'IMAP 邮箱列表加载失败，请稍后重试。'
      return
    }

    mailSubscriptionConfigs.value = configsResult.value
    imapSubscriptionStates.value = Object.fromEntries(configsResult.value.map(config => [config.id, {
      subscription: null,
      updating: false,
      error: '',
    }]))

    const subscriptionResults = await Promise.allSettled(
      configsResult.value.map(config => mailApi.getImapSubscription(config.id)),
    )
    if (loadVersion !== outlookSubscriptionLoadVersion
      || !serviceConnectionsDialogOpen.value
      || serviceConnectionTab.value !== 'subscriptions') return

    for (const [index, result] of subscriptionResults.entries()) {
      const config = configsResult.value[index]
      if (!config) continue
      if (result.status === 'fulfilled') {
        imapSubscriptionStates.value[config.id] = {
          subscription: result.value,
          updating: false,
          error: '',
        }
        continue
      }
      if (handleUnauthorized(result.reason)) {
        performCloseServiceConnectionsDialog()
        return
      }
      imapSubscriptionStates.value[config.id] = {
        subscription: null,
        updating: false,
        error: isApiError(result.reason)
          ? result.reason.message
          : '该邮箱的订阅状态加载失败，请稍后重试。',
      }
    }
  } finally {
    if (loadVersion === outlookSubscriptionLoadVersion) mailSubscriptionsLoading.value = false
  }
}

const updateOutlookSubscription = async (enabled: boolean | null) => {
  const subscription = outlookSubscription.value
  const conversation = currentConversation.value
  if (enabled === null || !subscription || outlookSubscriptionUpdating.value || enabled === subscription.enabled) return
  if (enabled && (!conversation?.thread_id || !outlookAuthorized.value || outlookNeedsReauthorization.value)) return

  outlookSubscriptionUpdating.value = true
  outlookSubscriptionActionError.value = ''
  try {
    if (enabled && conversation) {
      outlookSubscription.value = await mailApi.setOutlookSubscription({ enabled: true, agentId: conversation.name })
    } else {
      outlookSubscription.value = await mailApi.setOutlookSubscription({ enabled: false })
    }
  } catch (error) {
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    if (isApiError(error) && error.status === 409 && error.message.includes('Outlook')) {
      if (outlookAccount.value) outlookAccount.value.status = 'authorization_required'
    }
    outlookSubscriptionActionError.value = isApiError(error)
      ? error.message
      : `${enabled ? '开启' : '关闭'} Outlook 新邮件通知失败，请稍后重试。`
  } finally {
    outlookSubscriptionUpdating.value = false
  }
}

const updateImapSubscription = async (configId: number, enabled: boolean | null) => {
  const state = imapSubscriptionStates.value[configId]
  const conversation = currentConversation.value
  if (enabled === null || !state?.subscription || state.updating || enabled === state.subscription.enabled) return
  if (enabled && !conversation?.thread_id) return

  state.updating = true
  state.error = ''
  try {
    state.subscription = enabled && conversation
      ? await mailApi.setImapSubscription(configId, { enabled: true, agentId: conversation.name })
      : await mailApi.setImapSubscription(configId, { enabled: false })
  } catch (error) {
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    if (isApiError(error) && error.status === 404) {
      void loadMailSubscriptions()
      return
    }
    state.error = isApiError(error)
      ? error.message
      : `${enabled ? '开启' : '关闭'} IMAP 新邮件通知失败，请稍后重试。`
  } finally {
    state.updating = false
  }
}

const reloadImapSubscription = async (configId: number) => {
  const state = imapSubscriptionStates.value[configId]
  if (!state || state.updating) return
  state.updating = true
  state.error = ''
  try {
    state.subscription = await mailApi.getImapSubscription(configId)
  } catch (error) {
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    if (isApiError(error) && error.status === 404) {
      void loadMailSubscriptions()
      return
    }
    state.error = isApiError(error)
      ? error.message
      : '该邮箱的订阅状态加载失败，请稍后重试。'
  } finally {
    state.updating = false
  }
}

const goToOutlookAuthorization = () => {
  if (outlookSubscriptionUpdating.value) return
  activateServiceConnectionTab('oauth')
}

const goToImapConfig = (configId?: number) => {
  if (imapSubscriptionUpdating.value) return
  pendingMailConfigSelectionId.value = configId ?? null
  activateServiceConnectionTab('email')
}

const parseAuthorizationUrl = (value: string) => {
  const url = new URL(value)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('服务返回了不受支持的授权地址。')
  }
  return url.toString()
}

const authorizeOAuthService = async (service: OAuthServiceDTO) => {
  if (service.connected || oauthActionPending.value) return

  const authorizationWindow = window.open('about:blank', '_blank')
  if (!authorizationWindow) {
    showError('授权页面被浏览器阻止，请允许本站打开新标签页后重试。')
    return
  }

  try {
    authorizationWindow.opener = null
  } catch {
    // Some browsers prevent changing opener; navigation can still continue safely.
  }

  oauthAuthorizingAppKey.value = service.appKey
  try {
    const result = await oauthApi.authorize(service.appKey)
    const authorizationUrl = parseAuthorizationUrl(result.authorizationUrl)
    if (authorizationWindow.closed) throw new Error('授权页面已关闭，请重新发起授权。')
    authorizationWindow.location.replace(authorizationUrl)
    oauthRefreshOnFocus.value = true
  } catch (error) {
    authorizationWindow.close()
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    showError(isApiError(error)
      ? error.message
      : error instanceof Error ? error.message : '授权请求失败，请稍后重试。')
  } finally {
    oauthAuthorizingAppKey.value = null
  }
}

const openOAuthRevokeDialog = (service: OAuthServiceDTO) => {
  if (!service.connected || oauthActionPending.value) return
  oauthRevokeTarget.value = service
  oauthRevokeDialogOpen.value = true
}

const closeOAuthRevokeDialog = () => {
  if (oauthRevokingAppKey.value) return
  oauthRevokeDialogOpen.value = false
  oauthRevokeTarget.value = null
}

const revokeOAuthAuthorization = async () => {
  const service = oauthRevokeTarget.value
  if (!service?.connected || oauthActionPending.value) return

  oauthRevokingAppKey.value = service.appKey
  try {
    await oauthApi.revokeAuthorization(service.appKey)
    service.connected = false
    service.status = null
    service.scope = null
    service.expiresAt = null
    oauthRevokeDialogOpen.value = false
    oauthRevokeTarget.value = null
  } catch (error) {
    if (handleUnauthorized(error)) {
      oauthRevokeDialogOpen.value = false
      oauthRevokeTarget.value = null
      performCloseServiceConnectionsDialog()
      return
    }
    showError(isApiError(error) ? error.message : '取消授权失败，请稍后重试。')
  } finally {
    oauthRevokingAppKey.value = null
  }
}

const refreshOAuthServicesOnFocus = () => {
  if (!oauthRefreshOnFocus.value) return
  if (!serviceConnectionsDialogOpen.value) {
    oauthRefreshOnFocus.value = false
    return
  }
  if (serviceConnectionTab.value !== 'oauth') return
  oauthRefreshOnFocus.value = false
  void loadOAuthServices()
}

const persistMailConfig = async (): Promise<number | null> => {
  if (!mailFormValid.value) {
    touchAllMailFields()
    return null
  }
  const endpoint = selectedMailEndpoint.value
  if (!endpoint) {
    mailTouched.endpoint = true
    return null
  }

  const baseReq = {
    host: endpoint.host,
    port: endpoint.port,
    secure: endpoint.secure,
    username: normalizedMailUsername.value,
  }
  const displayName = normalizedMailDisplayName.value || undefined

  try {
    let configId: number
    if (mailEditorMode.value === 'create') {
      const req: CreateImapConfigReq = {
        ...baseReq,
        ...(displayName ? { displayName } : {}),
        password: mailForm.password,
      }
      const createdConfig = await mailApi.createImapConfig(req)
      configId = createdConfig.id
    } else {
      const config = activeMailConfig.value
      if (!config) throw new Error('未找到要更新的邮箱配置。')
      const req: UpdateImapConfigReq = {
        ...baseReq,
        ...(displayName ? { displayName } : {}),
      }
      if (mailForm.password.length > 0) req.password = mailForm.password
      await mailApi.updateImapConfig(config.id, req)
      configId = config.id
    }

    const configs = await mailApi.getImapConfigs()
    mailConfigs.value = configs
    const config = configs.find(item => item.id === configId)
    if (!config) throw new Error('保存后未读取到邮箱配置。')
    applyMailConfig(config)
    mailMobileEditorOpen.value = true
    return configId
  } catch (error) {
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return null
    }
    mailConfigSaveError.value = isApiError(error) ? error.message : '邮箱配置保存失败，请稍后重试。'
    return null
  }
}

const saveMailConfig = async () => {
  if (mailConfigBusy.value || mailConfigLoading.value || !mailFormDirty.value) return
  if (!mailFormValid.value) {
    touchAllMailFields()
    return
  }

  mailConfigSaving.value = true
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''

  try {
    const wasCreating = mailEditorMode.value === 'create'
    if (await persistMailConfig()) {
      mailConfigSuccess.value = wasCreating ? '邮箱连接配置已创建。' : '邮箱连接配置已保存。'
    }
  } finally {
    mailConfigSaving.value = false
  }
}

const testMailConnection = async () => {
  const config = activeMailConfig.value
  if (!config || mailConfigBusy.value || mailConfigLoading.value) return
  if (mailFormDirty.value && !mailFormValid.value) {
    touchAllMailFields()
    return
  }

  mailConnectionTesting.value = true
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''
  let configSaved = false
  let configId = config.id

  try {
    if (mailFormDirty.value) {
      mailConfigSaving.value = true
      try {
        const savedConfigId = await persistMailConfig()
        configSaved = savedConfigId !== null
        if (savedConfigId !== null) configId = savedConfigId
      } finally {
        mailConfigSaving.value = false
      }
      if (!configSaved) return
    }

    const result = await mailApi.testImapConfig(configId)
    if (result.connected) {
      mailConfigSuccess.value = '邮箱连接测试成功。'
    } else {
      mailConfigSaveError.value = configSaved ? '配置已保存，但连接测试失败。' : '邮箱连接测试失败。'
    }
  } catch (error) {
    if (handleUnauthorized(error)) {
      performCloseServiceConnectionsDialog()
      return
    }
    const message = isApiError(error) ? error.message : '邮箱连接测试失败，请稍后重试。'
    mailConfigSaveError.value = configSaved ? `配置已保存，但连接测试失败：${message}` : message
  } finally {
    mailConnectionTesting.value = false
  }
}

const loadConversations = async () => {
  conversationsLoading.value = true
  conversationsError.value = ''
  authRequired.value = false
  try {
    conversations.value = await chatApi.getConversations()
    const requestedThread = typeof route.query.thread === 'string' ? route.query.thread : ''
    const requestedAgent = typeof route.query.agent === 'string' ? route.query.agent : ''
    const requestedConversation = conversations.value.find(conversation => conversation.thread_id === requestedThread)
      ?? conversations.value.find(conversation => String(conversation.id) === requestedAgent)
    currentConversationId.value = requestedConversation?.name ?? conversations.value[0]?.name ?? ''
  } catch (error) {
    conversations.value = []
    if (!handleUnauthorized(error)) conversationsError.value = '会话列表加载失败。'
  } finally {
    conversationsLoading.value = false
  }
}

const loadMessages = async () => {
  const threadId = currentConversation.value?.thread_id
  if (!threadId) return
  stopActiveStream()
  resetMessagesPagination()
  const loadVersion = messagesLoadVersion
  let activeRun: ActiveRunDTO | null = null
  loading.value = true
  messagesError.value = ''
  currentMessages.value = []
  try {
    const result = await chatApi.getMessages(threadId, 0, MESSAGES_PAGE_SIZE)
    if (loadVersion !== messagesLoadVersion || currentConversation.value?.thread_id !== threadId) return
    currentMessages.value = result.messages.map(toHistoryMessage)
    messagesPage.value = result.pagination.page
    messagesHasMore.value = result.pagination.has_more
    messagesTotal.value = result.pagination.total
    clearUnread(threadId)
    activeRun = result.active_run
    if (activeRun) {
      const userMessage = activeRun.user_message
      if (!currentMessages.value.some(message => message.id === userMessage.id)) {
        currentMessages.value.push(toHistoryMessage(userMessage))
      }
      currentMessages.value.push({
        key: `run:${activeRun.run_id}:placeholder`,
        role: 'assistant',
        content: '',
        createdAt: activeRun.started_at,
        loading: true,
      })
    }
  } catch (error) {
    if (loadVersion === messagesLoadVersion && !handleUnauthorized(error)) messagesError.value = '消息加载失败。'
  } finally {
    if (loadVersion === messagesLoadVersion) {
      loading.value = false
      await nextTick()
      scrollToBottom()
    }
  }
  if (activeRun && loadVersion === messagesLoadVersion && currentConversation.value?.thread_id === threadId) {
    void streamActiveRun(activeRun.run_id, `run:${activeRun.run_id}:placeholder`, threadId)
  }
}

const streamActiveRun = async (runId: string, replyKey: string, threadId: string, allowMediaAutoOpen = false) => {
  if (activeRunId.value === runId && streamAbortController) return

  stopActiveStream()
  const controller = new AbortController()
  const currentStreamVersion = streamVersion
  streamAbortController = controller
  activeRunId.value = runId
  sending.value = true

  const placeholder = currentMessages.value.find(message => message.key === replyKey)
  if (!placeholder) {
    stopActiveStream()
    return
  }
  placeholder.content = ''
  placeholder.loading = true
  placeholder.toolCalls = []
  placeholder.sources = []
  activeStreamMessageKeys.add(replyKey)

  const initializedMessageKeys = new Set<string>()
  let placeholderClaimed = false
  let messageOrdinal = 0
  let currentStreamMessageKey: string | null = null
  let hasSeenMessageStart = false
  const messageKeysByServerId = new Map<string, string>()
  const pendingPresentations: MessageDTO['presentations'] = []
  let finalReplyKey: string | undefined

  const ensureStreamMessage = (ordinal: number) => {
    const messageKey = `run:${runId}:message:${ordinal}`
    let message = currentMessages.value.find(item => item.key === messageKey)

    if (!placeholderClaimed) {
      placeholderClaimed = true
      if (message && message !== placeholder) {
        const placeholderIndex = currentMessages.value.indexOf(placeholder)
        if (placeholderIndex >= 0) currentMessages.value.splice(placeholderIndex, 1)
        activeStreamMessageKeys.delete(placeholder.key)
      } else {
        activeStreamMessageKeys.delete(placeholder.key)
        placeholder.key = messageKey
        message = placeholder
      }
    }

    if (!message) {
      message = {
        key: messageKey,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        loading: true,
        toolCalls: [],
        sources: [],
      }
      currentMessages.value.push(message)
    }

    if (!initializedMessageKeys.has(messageKey)) {
      message.content = ''
      message.presentations = []
      message.loading = true
      message.toolCalls = []
      message.sources = []
      initializedMessageKeys.add(messageKey)
      activeStreamMessageKeys.add(messageKey)
    }

    return message
  }

  const ensureCurrentStreamMessage = () => {
    if (currentStreamMessageKey) {
      const currentMessage = currentMessages.value.find(item => item.key === currentStreamMessageKey)
      if (currentMessage) return currentMessage
    }

    if (messageOrdinal === 0) messageOrdinal = 1
    const message = ensureStreamMessage(messageOrdinal)
    currentStreamMessageKey = message.key
    return message
  }

  const activateNextMessage = (serverMessageId: string) => {
    const previousMessage = currentStreamMessageKey
      ? currentMessages.value.find(item => item.key === currentStreamMessageKey)
      : null
    const reuseCurrentMessage = previousMessage
      && (!previousMessage.content.trim() || (!hasSeenMessageStart && messageOrdinal === 1))
    if (!reuseCurrentMessage) messageOrdinal += 1
    hasSeenMessageStart = true

    const message = ensureStreamMessage(messageOrdinal)
    if (previousMessage && previousMessage.key !== message.key) previousMessage.loading = false
    message.loading = true
    currentStreamMessageKey = message.key
    messageKeysByServerId.set(serverMessageId, message.key)
    return message
  }

  const ensureMessageForEvent = (serverMessageId: string) => {
    const mappedKey = messageKeysByServerId.get(serverMessageId)
    const mappedMessage = mappedKey
      ? currentMessages.value.find(message => message.key === mappedKey)
      : undefined
    if (mappedMessage) return mappedMessage
    const message = ensureCurrentStreamMessage()
    messageKeysByServerId.set(serverMessageId, message.key)
    return message
  }

  const handleStreamEvent = (event: ChatRunStreamEvent) => {
    if (event.type === 'done') {
      const reply = currentMessages.value.find(message => message.key === finalReplyKey)
        ?? (pendingPresentations.some(item => item.kind === 'tour_media') ? ensureCurrentStreamMessage() : undefined)
      if (reply && pendingPresentations.length) reply.presentations = pendingPresentations.slice()
      const mediaUrl = allowMediaAutoOpen ? chatMediaAutoOpenUrl(pendingPresentations) : undefined
      pendingPresentations.length = 0
      if (mediaUrl) {
        try {
          window.open(mediaUrl, '_blank', 'noopener,noreferrer')
        } catch {
          // The card provides a direct link if the browser disallows an automatic open.
        }
      }
      nextTick(scrollToBottom)
      return
    }

    if (event.type === 'error') {
      pendingPresentations.length = 0
      const errorMessageKey = `run:${runId}:error`
      currentMessages.value = currentMessages.value.filter(message => !activeStreamMessageKeys.has(message.key))
      const existingError = currentMessages.value.find(message => message.key === errorMessageKey)
      if (existingError) {
        existingError.content = event.message
        existingError.createdAt = new Date().toISOString()
      } else {
        currentMessages.value.push({
          key: errorMessageKey,
          role: 'stream-error',
          content: event.message,
          createdAt: new Date().toISOString(),
        })
      }
      activeStreamMessageKeys.clear()
      nextTick(scrollToBottom)
      return
    }

    if (event.type === 'message_start') {
      activateNextMessage(event.message_id)
    } else if (event.type === 'text') {
      const message = ensureMessageForEvent(event.message_id)
      message.content += event.content
      if (event.content.trim()) finalReplyKey = message.key
    } else if (event.type === 'presentation') {
      finalReplyKey = undefined
      const { presentation } = event
      if (presentation.kind === 'tour_media') {
        pendingPresentations.push(presentation)
      } else {
        const seen = new Set(pendingPresentations.flatMap(item => item.kind === 'tour_location'
          && item.tour.tour_id === presentation.tour.tour_id ? item.venues.map(venue => venue.venue_id) : []))
        const venues = presentation.venues.filter(venue => {
          if (seen.has(venue.venue_id)) return false
          seen.add(venue.venue_id)
          return true
        })
        if (venues.length) pendingPresentations.push({ ...presentation, venues })
      }
    } else if (event.type === 'source') {
      const source = normalizeMessageSource({
        id: event.source_id,
        title: event.title,
        url: event.url,
      })
      if (source) {
        const message = ensureMessageForEvent(event.message_id)
        const exists = message.sources?.some(item => item.url === source.url)
        if (!exists) (message.sources ??= []).push(source)
      }
    } else if (event.type === 'tool_call') {
      const message = ensureMessageForEvent(event.message_id)
      const existingToolCall = message.toolCalls?.find(item => item.id === event.tool_call_id)
      if (existingToolCall) {
        existingToolCall.name = event.tool_name
        existingToolCall.status = 'running'
      } else {
        message.toolCalls?.push({ id: event.tool_call_id, name: event.tool_name, status: 'running' })
      }
    } else if (event.type === 'tool_result') {
      const message = ensureMessageForEvent(event.message_id)
      const status: ToolCallStatus = event.is_error ? 'error' : 'success'
      const existingToolCall = message.toolCalls?.find(item => item.id === event.tool_call_id)
      if (existingToolCall) {
        existingToolCall.name = event.tool_name
        existingToolCall.status = status
      } else {
        message.toolCalls?.push({ id: event.tool_call_id, name: event.tool_name, status })
      }
    }
    nextTick(scrollToBottom)
  }

  try {
    await chatApi.streamRun(runId, (event) => {
      if (currentStreamVersion !== streamVersion || currentConversation.value?.thread_id !== threadId) return
      handleStreamEvent(event)
    }, controller.signal)
  } catch (error) {
    if (currentStreamVersion === streamVersion && !controller.signal.aborted) {
      currentMessages.value = currentMessages.value.filter(message => (
        !activeStreamMessageKeys.has(message.key) || message.content.trim().length > 0 || Boolean(message.sources?.length || message.presentations?.length)
      ))
      if (!handleUnauthorized(error)) showError('回复连接中断，刷新页面可继续获取。')
    }
  } finally {
    if (currentStreamVersion === streamVersion) {
      for (const messageKey of activeStreamMessageKeys) {
        const message = currentMessages.value.find(item => item.key === messageKey)
        if (message) {
          message.loading = false
          message.toolCalls = message.toolCalls?.filter(toolCall => toolCall.status !== 'running')
        }
      }
      activeStreamMessageKeys.clear()
      streamAbortController = null
      activeRunId.value = null
      sending.value = false
      await nextTick()
      scrollToBottom()
    }
  }
}

const loadOlderMessages = async () => {
  const threadId = currentConversation.value?.thread_id
  if (!threadId || authRequired.value || loading.value || loadingMore.value || !messagesHasMore.value) return

  const loadVersion = messagesLoadVersion
  const nextPage = messagesPage.value + 1
  const messagesArea = messagesAreaRef.value
  const previousScrollHeight = messagesArea?.scrollHeight ?? 0
  const previousScrollTop = messagesArea?.scrollTop ?? 0
  followingLatestMessages = false
  loadingMore.value = true
  historyLoadError.value = false
  let loadedPage = false

  try {
    const result = await chatApi.getMessages(threadId, nextPage, MESSAGES_PAGE_SIZE)
    if (loadVersion !== messagesLoadVersion || currentConversation.value?.thread_id !== threadId) return

    const existingIds = new Set(currentMessages.value.flatMap(message => message.id ? [message.id] : []))
    const olderMessages = result.messages
      .filter(message => !existingIds.has(message.id))
      .map(toHistoryMessage)
    currentMessages.value = [...olderMessages, ...currentMessages.value]
    messagesPage.value = result.pagination.page
    messagesHasMore.value = result.pagination.has_more
    messagesTotal.value = result.pagination.total
    loadedPage = true

    await nextTick()
    if (messagesArea && messagesAreaRef.value === messagesArea) {
      messagesArea.scrollTop = messagesArea.scrollHeight - previousScrollHeight + previousScrollTop
    }
  } catch (error) {
    if (loadVersion === messagesLoadVersion && !handleUnauthorized(error)) {
      historyLoadError.value = true
      showError('更早的消息加载失败，请稍后重试。')
    }
  } finally {
    if (loadVersion === messagesLoadVersion) {
      loadingMore.value = false
      await nextTick()
      const area = messagesAreaRef.value
      if (loadedPage && messagesHasMore.value && area && area.scrollHeight <= area.clientHeight + 1) {
        void loadOlderMessages()
      }
    }
  }
}

const onHistoryIntersect = (isIntersecting: boolean) => {
  if (isIntersecting && !historyLoadError.value) void loadOlderMessages()
}

const selectConversation = async (id: string) => {
  if (conversationSelectionDisabled.value) return
  drawerOpen.value = false
  if (id === currentConversationId.value) return
  stopActiveStream()
  currentConversationId.value = id
  currentMessages.value = []
  await loadMessages()
  const threadId = currentConversation.value?.thread_id
  if (threadId && route.query.thread !== threadId) {
    await router.replace({
      query: {
        ...route.query,
        agent: String(currentConversation.value?.id ?? ''),
        thread: threadId,
      },
    })
  }
}

const refreshCurrentThreadFromNotification = async (threadId: string) => {
  if (currentConversation.value?.thread_id !== threadId) return
  if (loading.value || sending.value || activeRunId.value) {
    pendingNotificationRefresh = threadId
    return
  }

  const loadVersion = messagesLoadVersion
  try {
    const result = await chatApi.getMessages(threadId, 0, MESSAGES_PAGE_SIZE)
    if (loadVersion !== messagesLoadVersion || currentConversation.value?.thread_id !== threadId) return

    const latestIds = new Set(result.messages.map(message => message.id))
    const olderHistory = currentMessages.value.filter(message => message.id && !latestIds.has(message.id))
    currentMessages.value = [
      ...olderHistory,
      ...result.messages.map(toHistoryMessage),
    ].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))
    messagesPage.value = result.pagination.page
    messagesHasMore.value = result.pagination.has_more
    messagesTotal.value = result.pagination.total
    clearUnread(threadId)
    await nextTick()
    scrollToBottom()
  } catch (error) {
    if (!handleUnauthorized(error)) showError('新消息刷新失败，请稍后重试。')
  }
}

watch(currentConversation, (conversation) => {
  setActiveThread(conversation?.thread_id ?? null)
})

watch(() => notificationStore.notificationRevision, () => {
  const threadId = notificationStore.latestNotification?.thread_id
  if (threadId && threadId === currentConversation.value?.thread_id) {
    void refreshCurrentThreadFromNotification(threadId)
  }
})

watch(() => notificationStore.pushRevision, () => {
  const threadId = notificationStore.latestPushSignal?.threadId
  if (threadId && threadId === currentConversation.value?.thread_id) {
    void refreshCurrentThreadFromNotification(threadId)
  }
})

watch([loading, sending, activeRunId], ([isLoading, isSending, runId]) => {
  if (isLoading || isSending || runId || !pendingNotificationRefresh) return
  const threadId = pendingNotificationRefresh
  pendingNotificationRefresh = null
  void refreshCurrentThreadFromNotification(threadId)
})

watch([() => route.query.thread, () => route.query.agent], async ([thread, agent]) => {
  if (conversationsLoading.value) return
  const conversation = conversations.value.find(item => typeof thread === 'string' && item.thread_id === thread)
    ?? conversations.value.find(item => typeof agent === 'string' && String(item.id) === agent)
  if (!conversation || conversation.name === currentConversationId.value) return
  stopActiveStream()
  currentConversationId.value = conversation.name
  currentMessages.value = []
  await loadMessages()
})

const refreshProactiveStatus = (settings: { agentId: string; enabled: boolean }) => {
  const conversation = conversations.value.find(item => item.name === settings.agentId)
  if (conversation) conversation.proactive_enabled = settings.enabled
}

const openClearContextDialog = () => {
  settingsMenuOpen.value = false
  clearContextDialogOpen.value = true
}

const resetServiceConnectionsState = () => {
  mailConfigLoadVersion += 1
  oauthServicesLoadVersion += 1
  outlookSubscriptionLoadVersion += 1
  mailDiscardDialogOpen.value = false
  pendingMailAction = null
  mailConfigLoading.value = false
  mailConfigLoadError.value = ''
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''
  mailConfigs.value = []
  mailEndpoints.value = []
  resetMailEditor()
  oauthRevokeDialogOpen.value = false
  oauthRevokeTarget.value = null
  oauthRefreshOnFocus.value = false
  oauthServicesLoading.value = false
  oauthServicesError.value = ''
  oauthServices.value = []
  outlookAccount.value = null
  outlookSubscription.value = null
  outlookSubscriptionUpdating.value = false
  outlookSubscriptionLoadError.value = ''
  outlookSubscriptionActionError.value = ''
  mailSubscriptionsLoading.value = false
  mailSubscriptionConfigs.value = []
  imapSubscriptionStates.value = {}
  imapSubscriptionsLoadError.value = ''
  pendingMailConfigSelectionId.value = null
}

const openChatSettingsPage = (page: ChatSettingsPage) => {
  settingsMenuOpen.value = false
  void router.push({
    query: { ...route.query, settings: page },
    hash: route.hash,
    state: { openedChatSettings: true },
  })
}

const closeChatSettingsPage = () => {
  if (router.options.history.state.openedChatSettings === true) {
    router.back()
    return
  }

  void router.replace({ query: { ...route.query, settings: undefined }, hash: route.hash })
}

const performCloseServiceConnectionsDialog = () => {
  if (serviceConnectionsDialogOpen.value) closeChatSettingsPage()
}

const resetAiProfileForm = () => {
  aiProfileForm.nickname = ''
  aiProfileForm.cityname = ''
  aiProfileForm.timezone = ''
  aiProfileForm.birthday = ''
}

const applyAiProfile = (profile: AiUserProfileDTO | null) => {
  aiProfileForm.nickname = profile?.nickname ?? ''
  aiProfileForm.cityname = profile?.cityname ?? ''
  aiProfileForm.timezone = profile?.timezone ?? ''
  aiProfileForm.birthday = profile?.birthday ?? ''
}

const canSaveAiProfile = computed(() => {
  if (aiProfileSaving.value || aiProfileLoading.value) return false
  if (Array.from(aiProfileForm.nickname).length > 64) return false
  if (Array.from(aiProfileForm.cityname).length > 128) return false
  if (aiProfileForm.timezone.length > 64) return false
  return !aiProfileForm.birthday || /^\d{4}-\d{2}-\d{2}$/.test(aiProfileForm.birthday)
})

const loadAiProfile = async () => {
  const loadVersion = aiProfileLoadVersion
  aiProfileLoading.value = true
  try {
    const profile = await accountApi.queryAiUserProfile()
    if (loadVersion === aiProfileLoadVersion) applyAiProfile(profile)
  } catch (error) {
    if (loadVersion !== aiProfileLoadVersion) return
    if (handleUnauthorized(error)) {
      closeChatSettingsPage()
      return
    }
    aiProfileError.value = isApiError(error) ? error.message : '个人资料加载失败，请稍后重试。'
  } finally {
    if (loadVersion === aiProfileLoadVersion) aiProfileLoading.value = false
  }
}

const saveAiProfile = async () => {
  if (!canSaveAiProfile.value) return
  aiProfileSaving.value = true
  aiProfileSaveError.value = ''
  aiProfileSuccess.value = false
  try {
    const profile = await accountApi.updateAiUserProfile({
      nickname: aiProfileForm.nickname.trim() || null,
      cityname: aiProfileForm.cityname.trim() || null,
      timezone: aiProfileForm.timezone.trim() || null,
      birthday: aiProfileForm.birthday || null,
    })
    applyAiProfile(profile)
    aiProfileSuccess.value = true
  } catch (error) {
    if (handleUnauthorized(error)) {
      closeChatSettingsPage()
      return
    }
    aiProfileSaveError.value = isApiError(error) ? error.message : '个人资料保存失败，请稍后重试。'
  } finally {
    aiProfileSaving.value = false
  }
}

const activateServiceConnectionTab = (tab: ServiceConnectionTab) => {
  mailConfigLoadVersion += 1
  oauthServicesLoadVersion += 1
  outlookSubscriptionLoadVersion += 1
  mailConfigLoading.value = false
  oauthServicesLoading.value = false
  mailSubscriptionsLoading.value = false
  serviceConnectionTab.value = tab

  if (tab === 'email') {
    resetMailEditor()
    void loadMailConfig()
    return
  }

  if (tab === 'subscriptions') {
    resetMailEditor()
    oauthRefreshOnFocus.value = false
    void loadMailSubscriptions()
    return
  }

  resetMailEditor()
  mailConfigLoadError.value = ''
  mailConfigSaveError.value = ''
  mailConfigSuccess.value = ''
  oauthRefreshOnFocus.value = false
  void loadOAuthServices()
}

const requestServiceConnectionTab = (value: unknown) => {
  if ((value !== 'oauth' && value !== 'email' && value !== 'subscriptions')
    || value === serviceConnectionTab.value
    || serviceConnectionsBusy.value) return

  const switchTab = () => activateServiceConnectionTab(value)
  if (serviceConnectionTab.value === 'email') {
    runAfterMailDiscard(switchTab)
    return
  }
  switchTab()
}

onBeforeRouteUpdate((to, from) => {
  if (to.query.settings === from.query.settings || authRequired.value) return
  if (from.query.settings === 'profile' && aiProfileSaving.value) return false
  if (from.query.settings !== 'services') return
  if (serviceConnectionsBusy.value) return false
  if (!mailFormDirty.value) return

  runAfterMailDiscard(() => {
    resetMailEditor()
    closeChatSettingsPage()
  })
  return false
})

const clearContext = async () => {
  const conversation = currentConversation.value
  if (!conversation || creatingThread.value) return
  creatingThread.value = true
  stopActiveStream()
  try {
    const thread = await chatApi.createThread(conversation.name)
    conversation.thread_id = thread.thread_id
    resetMessagesPagination()
    currentMessages.value = []
    messagesError.value = ''
    clearContextDialogOpen.value = false
  } catch (error) {
    if (handleUnauthorized(error)) {
      clearContextDialogOpen.value = false
    } else {
      showError('上下文清空失败，请稍后重试。')
    }
  } finally {
    creatingThread.value = false
  }
}

const onMessageKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  void sendMessage()
}

const uploadSelectedImage = async (image: ChatImageDraft) => {
  image.status = 'uploading'
  image.error = undefined
  try {
    const file = image.fromClipboard ? await prepareClipboardImage(image.file) : image.file
    const { path } = await commonApi.uploadImage(file, 'qq-images')
    image.url = assetUrl(path)
    image.status = 'uploaded'
  } catch (error) {
    image.status = 'failed'
    image.error = error instanceof Error ? error.message : '图片上传失败，请重试。'
    if (!handleUnauthorized(error)) showError(image.error)
  }
}

const addSelectedImages = (files: File[], fromClipboard = false) => {
  const conversationId = currentConversationId.value
  if (!conversationId || loading.value || creatingThread.value || submittingMessage.value) return
  if (!imageDrafts.has(conversationId)) imageDrafts.set(conversationId, [])
  const drafts = imageDrafts.get(conversationId)!
  for (const file of files) {
    if (drafts.length >= MAX_CHAT_IMAGES) {
      showError('每条消息最多发送 4 张图片。')
      break
    }
    if (!fromClipboard && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showError('聊天图片仅支持 JPEG、PNG、WebP。')
      continue
    }
    if (!file.size || (!fromClipboard && file.size > MAX_CHAT_IMAGE_BYTES)) {
      showError('图片不能为空或超过 10 MiB。')
      continue
    }
    const draft = reactive<ChatImageDraft>({
      id: crypto.randomUUID(),
      file,
      fromClipboard,
      previewUrl: URL.createObjectURL(file),
      status: 'uploading',
    })
    drafts.push(draft)
    void uploadSelectedImage(draft)
  }
}

const onImageSelection = (event: Event) => {
  if (!(event.target instanceof HTMLInputElement)) return
  addSelectedImages(Array.from(event.target.files ?? []))
  event.target.value = ''
}

const onImagePaste = (event: ClipboardEvent) => {
  const clipboard = event.clipboardData
  if (!clipboard) return
  const files = Array.from(clipboard.files).filter(file => file.type.startsWith('image/'))
  if (!files.length) return
  if (!clipboard.getData('text/plain')) event.preventDefault()
  addSelectedImages(files, true)
}

const removeSelectedImage = (image: ChatImageDraft) => {
  const drafts = selectedImages.value
  const index = drafts.findIndex(draft => draft.id === image.id)
  if (index === -1) return
  drafts.splice(index, 1)
  URL.revokeObjectURL(image.previewUrl)
}

const clearSelectedImages = (conversationId: string) => {
  for (const image of imageDrafts.get(conversationId) ?? []) URL.revokeObjectURL(image.previewUrl)
  imageDrafts.delete(conversationId)
}

const sendMessage = async () => {
  const content = inputMessage.value.trim()
  const conversation = currentConversation.value
  if (!canSendMessage.value || !conversation) return
  const imageUrls = selectedImages.value.flatMap(image => image.url ? [image.url] : [])
  submittingMessage.value = true
  sending.value = true
  messagesError.value = ''
  const nowIso = new Date().toISOString()
  let replyKey = `local:reply:${crypto.randomUUID()}`
  currentMessages.value.push({ key: replyKey, role: 'assistant', content: '', createdAt: nowIso, loading: true })
  await nextTick()
  scrollToBottom()
  try {
    const threadId = conversation.thread_id
    const run = await chatApi.sendMessage({
      content, agentId: conversation.name, threadId, imageUrls: imageUrls.length ? imageUrls : undefined,
    })
    if (currentConversation.value !== conversation || (threadId && run.thread_id !== threadId)) {
      const idx = currentMessages.value.findIndex(message => message.key === replyKey)
      if (idx >= 0 && !currentMessages.value[idx]?.content) currentMessages.value.splice(idx, 1)
      sending.value = false
      return
    }
    conversation.thread_id = run.thread_id
    inputMessage.value = ''
    clearSelectedImages(conversation.name)
    const replyIndex = currentMessages.value.findIndex(message => message.key === replyKey)
    const userMessage = toHistoryMessage(run.user_message)
    const reply = currentMessages.value[replyIndex] ?? {
      key: replyKey, role: 'assistant' as const, content: '', createdAt: nowIso, loading: true,
    }
    replyKey = `run:${run.run_id}:placeholder`
    reply.key = replyKey
    if (replyIndex >= 0) currentMessages.value.splice(replyIndex, 1, userMessage, reply)
    else currentMessages.value.push(userMessage, reply)
    void streamActiveRun(run.run_id, replyKey, run.thread_id, true)
    if (route.query.thread !== run.thread_id) {
      void router.replace({ query: { ...route.query, agent: String(conversation.id), thread: run.thread_id }, hash: route.hash })
    }
    await nextTick()
    scrollToBottom()
  } catch (error) {
    const idx = currentMessages.value.findIndex(message => message.key === replyKey)
    if (idx >= 0 && !currentMessages.value[idx]?.content) currentMessages.value.splice(idx, 1)
    if (!handleUnauthorized(error)) showError(isApiError(error) ? error.message : '消息发送失败，请重试。')
    sending.value = false
    await nextTick()
    scrollToBottom()
  } finally {
    submittingMessage.value = false
  }
}
onMounted(async () => {
  watch(() => route.query.settings, (page, previousPage) => {
    if (page === 'profile' || previousPage === 'profile') {
      aiProfileLoadVersion += 1
      aiProfileError.value = ''
      aiProfileSaveError.value = ''
      aiProfileSuccess.value = false
      if (page === 'profile') {
        resetAiProfileForm()
        void loadAiProfile()
      }
    }
    if (page === 'services' || previousPage === 'services') {
      serviceConnectionTab.value = 'oauth'
      resetServiceConnectionsState()
      if (page === 'services') void loadOAuthServices()
    }
  }, { immediate: true })
  window.addEventListener('focus', refreshOAuthServicesOnFocus)
  await loadConversations()
  await loadMessages()
})
onBeforeUnmount(() => {
  for (const conversationId of imageDrafts.keys()) clearSelectedImages(conversationId)
  window.removeEventListener('focus', refreshOAuthServicesOnFocus)
  setActiveThread(null)
  stopActiveStream()
})
</script>

<style scoped>
.chatbox-page {
  max-width: 1440px;
  margin: auto;
  padding: 28px 32px 24px;
  height: calc(100dvh - var(--site-nav-height));
  min-height: 440px;
  display: flex;
  flex-direction: column;
}

.chat-page-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: var(--site-space-3);
  margin-bottom: 22px;
  flex-shrink: 0;
}

.chat-page-heading .eyebrow {
  font-size: 0.6rem;
}

.chat-page-heading h1 {
  font-size: 1.5rem;
  font-weight: 600;
  margin-top: 5px;
}

.chat-page-heading > p {
  font-size: 0.8rem;
}

.chatbox-container {
  display: flex;
  gap: 20px;
  flex: 1;
  min-height: 0;
}

.desktop-conversations {
  width: 280px;
  flex-shrink: 0;
  overflow: hidden;
}

.chat-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 24px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--site-border);
}

.header-avatar {
  flex-shrink: 0;
}

.chat-header-text {
  min-width: 0;
  flex: 1;
}

.chat-header h2 {
  font-size: 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-header p {
  color: var(--site-muted);
  font-size: 0.72rem;
  margin-top: 3px;
}

.chat-settings-trigger {
  flex-shrink: 0;
}

.chat-settings-menu {
  width: min(360px, calc(100vw - 24px));
  padding-block: 6px;
  border: 1px solid var(--site-border);
}

.chat-setting-item {
  min-height: 76px;
  padding-block: 10px;
}

.chat-setting-description {
  margin-top: 4px;
  color: var(--site-muted);
  font-size: 0.72rem;
  line-height: 1.55;
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
  -webkit-line-clamp: unset;
}

.chat-setting-item :deep(.v-list-item__prepend) {
  align-self: start;
  padding-top: 3px;
}

.email-config-page {
  display: flex;
  flex-direction: column;
  background: var(--site-bg) !important;
  border-radius: 0 !important;
}

.email-config-toolbar {
  flex: 0 0 auto;
  border-bottom: 0;
}

.email-config-toolbar :deep(.v-toolbar-title) {
  font-size: 1rem;
  font-weight: 700;
  text-align: center;
}

.service-connections-tabs {
  flex: 0 0 auto;
  width: min(560px, 100%);
  align-self: center;
  background: var(--site-surface);
}

.service-connections-tabs :deep(.v-tab) {
  min-height: 52px;
  font-weight: 650;
}

.email-config-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 40px 24px;
}

.email-config-shell {
  width: min(720px, 100%);
  margin: 0 auto;
}

.email-config-shell-wide {
  width: min(1120px, 100%);
}

.email-config-intro {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 28px;
}

.email-config-icon {
  width: 72px;
  height: 72px;
  flex: 0 0 72px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--site-soft);
}

.email-config-intro h2 {
  margin-top: 6px;
  font-size: 1.5rem;
  font-weight: 650;
}

.email-config-intro > div > p:last-child {
  margin-top: 8px;
  color: var(--site-muted);
  font-size: 0.9rem;
  line-height: 1.7;
}

.email-config-state {
  min-height: 320px;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 12px;
  padding: 32px;
  text-align: center;
  color: var(--site-muted);
}

.email-config-state h3 {
  color: var(--site-text);
  font-size: 1.1rem;
}

.email-config-state .v-btn {
  margin-top: 6px;
}

.email-config-workspace {
  display: grid;
  grid-template-columns: minmax(260px, 320px) minmax(0, 1fr);
  min-height: 480px;
  overflow: hidden;
  border: 1px solid var(--site-border);
  border-radius: 12px;
  background: var(--site-surface);
}

.email-account-panel {
  min-width: 0;
  border-right: 1px solid var(--site-border);
  background: color-mix(in srgb, var(--site-soft) 40%, var(--site-surface));
}

.email-config-workspace-mobile {
  grid-template-columns: minmax(0, 1fr);
}

.email-config-workspace-mobile .email-account-panel {
  border-right: 0;
}

.email-account-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 72px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--site-border);
}

.email-account-panel-header > div {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.email-account-panel-header strong {
  font-size: 0.9rem;
}

.email-account-panel-header span {
  color: var(--site-muted);
  font-size: 0.72rem;
}

.email-account-list {
  padding: 8px;
  background: transparent;
}

.email-account-list :deep(.v-list-item) {
  margin-bottom: 4px;
  border-radius: 8px;
}

.email-account-list :deep(.v-list-item-subtitle) {
  white-space: pre-line;
  line-height: 1.5;
}

.email-account-empty,
.email-editor-placeholder {
  min-height: 330px;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 10px;
  padding: 32px;
  text-align: center;
  color: var(--site-muted);
}

.email-account-empty strong,
.email-editor-placeholder h3 {
  color: var(--site-text);
}

.email-account-empty span,
.email-editor-placeholder p {
  max-width: 340px;
  font-size: 0.8rem;
  line-height: 1.65;
}

.email-editor-panel {
  min-width: 0;
  padding: 24px;
}

.email-mobile-back {
  justify-self: start;
  margin-left: -12px;
}

.oauth-service-list {
  display: grid;
  gap: 12px;
}

.oauth-service-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 20px;
  padding: 18px;
  border: 1px solid var(--site-border);
  border-radius: 8px;
  background: var(--site-surface);
}

.oauth-service-main,
.oauth-service-title {
  min-width: 0;
}

.oauth-service-summary {
  display: flex;
  align-items: flex-start;
  min-width: 0;
  gap: 14px;
}

.oauth-service-main {
  flex: 1;
}

.oauth-service-avatar {
  flex: 0 0 auto;
  border: 1px solid var(--site-border);
}

.oauth-service-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.oauth-service-title {
  flex: 1;
}

.oauth-service-title h3 {
  font-size: 1rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.oauth-service-title span {
  display: block;
  margin-top: 3px;
  color: var(--site-muted);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  overflow-wrap: anywhere;
}

.oauth-service-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 14px;
}

.oauth-service-meta > div {
  display: flex;
  min-width: 0;
  gap: 6px;
  font-size: 0.75rem;
  line-height: 1.55;
}

.oauth-service-meta dt {
  flex: 0 0 auto;
  color: var(--site-muted);
}

.oauth-service-meta dd {
  min-width: 0;
  color: var(--site-text);
  overflow-wrap: anywhere;
}

.oauth-service-action {
  min-width: 108px;
}

.mail-subscription-panel,
.mail-subscription-section {
  display: grid;
  gap: 16px;
}

.mail-subscription-panel {
  gap: 32px;
}

.mail-subscription-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.mail-subscription-section-heading h3 {
  font-size: 1.15rem;
}

.mail-subscription-section-heading p {
  margin-top: 4px;
  color: var(--site-muted);
  font-size: 0.82rem;
  line-height: 1.6;
}

.mail-subscription-empty {
  min-height: 220px;
  border: 1px dashed var(--site-border);
  border-radius: 12px;
}

.outlook-subscription-alert {
  line-height: 1.65;
}

.outlook-subscription-card {
  overflow: hidden;
  border: 1px solid var(--site-border);
  border-radius: 12px;
  background: var(--site-surface);
}

.outlook-subscription-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 22px 24px;
}

.outlook-subscription-heading > div {
  min-width: 0;
}

.outlook-subscription-heading > .v-switch {
  flex: 0 0 auto;
}

.outlook-subscription-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.outlook-subscription-title h3 {
  font-size: 1.05rem;
}

.outlook-subscription-heading p,
.outlook-subscription-note {
  color: var(--site-muted);
  font-size: 0.82rem;
  line-height: 1.7;
}

.outlook-subscription-heading p {
  margin-top: 8px;
}

.outlook-subscription-meta {
  display: grid;
  gap: 14px;
  padding: 20px 24px;
}

.outlook-subscription-meta > div {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}

.outlook-subscription-meta dt {
  color: var(--site-muted);
  font-size: 0.78rem;
}

.outlook-subscription-meta dd {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

.outlook-subscription-note {
  padding-inline: 4px;
}

.imap-subscription-card-alert {
  margin: 16px 16px 0;
}

.imap-subscription-note {
  padding: 0 24px 20px;
}

.email-config-form {
  width: min(640px, 100%);
  margin: 0 auto;
  display: grid;
  gap: 18px;
}

.email-config-status {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--site-border);
  border-radius: 8px;
  background: var(--site-surface);
}

.email-config-status > div {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.email-config-status strong {
  font-size: 0.9rem;
}

.email-config-status span {
  color: var(--site-muted);
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}

.email-endpoint-select :deep(.v-field__input),
.email-endpoint-select :deep(.v-select__selection) {
  min-width: 0;
}

.email-endpoint-select :deep(.v-select__selection) {
  width: 100%;
  max-width: 100%;
}

.email-endpoint-selection {
  min-width: 0;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
}

.email-endpoint-host {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.email-endpoint-meta {
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--site-muted);
  font-size: 0.75rem;
  white-space: nowrap;
}

.email-endpoint-option :deep(.v-list-item-subtitle) {
  margin-top: 2px;
  color: var(--site-muted);
  font-size: 0.75rem;
}

.email-password-note {
  color: var(--site-muted);
  font-size: 0.75rem;
}

.email-password-note {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: -8px;
}

.email-config-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

.email-config-test-button {
  margin-right: auto;
}

.messages-area {
  min-height: 0;
  min-width: 0;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: var(--site-space-3);
  display: flex;
  flex-direction: column;
  gap: var(--site-space-3);
  scrollbar-width: thin;
  scrollbar-color: #9bbeb6 transparent;
}

.messages-area:focus-visible {
  outline-offset: -4px;
}

.chat-state {
  margin: auto;
  text-align: center;
  padding: 28px 12px;
  max-width: 440px;
  color: var(--site-muted);
}

.chat-state h3 {
  margin: 10px 0;
  color: var(--site-text);
  font-size: 1.5rem;
  font-weight: 550;
}

.chat-state p {
  font-size: 0.88rem;
  line-height: 1.85;
}

.chat-state .eyebrow {
  font-size: 0.6rem;
}

.chat-state .v-btn {
  margin-top: 22px;
}

.state-icon {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  margin: 0 auto 22px;
  border: 1px solid var(--site-border);
  border-radius: 24px;
  background: var(--site-soft);
  color: var(--site-accent);
}

.message-row {
  display: flex;
  align-items: start;
  gap: 10px;
  flex-shrink: 0;
  min-width: 0;
}

.message-self {
  justify-content: flex-end;
}

.message-signal {
  width: 100%;
  justify-content: center;
  padding-block: 2px;
}

.signal-message {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  max-width: min(760px, 100%);
  color: var(--site-muted);
  font-size: 0.72rem;
  line-height: 1.5;
  text-align: center;
  overflow-wrap: anywhere;
}

.stream-error-message {
  color: rgb(var(--v-theme-error));
}

.message-avatar {
  flex-shrink: 0;
}

.message-self .message-avatar {
  order: 2;
}

.message-bubble-wrapper {
  display: flex;
  flex-direction: column;
  align-items: start;
  min-width: 0;
  max-width: min(760px, 85%);
}

.message-self .message-bubble-wrapper {
  align-items: end;
}

.message-card-wrapper {
  width: 28rem;
}

.message-author {
  color: var(--site-muted);
  font-size: 0.72rem;
  margin-bottom: 6px;
}

.message-bubble {
  max-width: 100%;
  min-width: 0;
  padding: 14px 18px;
  border: 1px solid var(--site-border);
  border-radius: 0 16px 16px 16px;
}

.bubble-other {
  background: var(--site-bg);
}

.bubble-self {
  background: #ddf3ed;
  border-color: #c4e8df;
  border-radius: 16px 0 16px 16px;
}

.message-bubble.bubble-images-only {
  padding: 0;
  border: 0;
  background: transparent;
  overflow: hidden;
}

.message-text {
  font-size: 1rem;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 0;
}

.message-time {
  font-size: 0.67rem;
  color: var(--site-muted);
  margin-top: 6px;
}

.reply-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.85rem;
  color: var(--site-muted);
}

.tool-status-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 10px;
}

.tool-status-list:first-child {
  margin-top: 0;
}

.tool-status {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  font-size: 0.78rem;
  line-height: 1.5;
  color: var(--site-muted);
  overflow-wrap: anywhere;
}

.tool-status-success {
  color: rgb(var(--v-theme-success));
  animation: tool-status-expire 2s ease forwards;
}

.tool-status-error {
  color: rgb(var(--v-theme-error));
  animation: tool-status-expire 2s ease forwards;
}

@keyframes tool-status-expire {
  0%, 78% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tool-status-success,
  .tool-status-error {
    animation-name: tool-status-expire-reduced;
  }
}

@keyframes tool-status-expire-reduced {
  from, to {
    opacity: 1;
  }
}

.history-loader {
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--site-space-1);
  flex-shrink: 0;
  color: var(--site-muted);
  font-size: 0.72rem;
}

.markdown-content {
  white-space: normal;
}

.markdown-content :deep(p), .markdown-content :deep(ul), .markdown-content :deep(ol), .markdown-content :deep(blockquote), .markdown-content :deep(pre), .markdown-content :deep(table) {
  margin: 0 0 0.85em;
}

.markdown-content :deep(:last-child) {
  margin-bottom: 0;
}

.markdown-content :deep(h1), .markdown-content :deep(h2), .markdown-content :deep(h3), .markdown-content :deep(h4), .markdown-content :deep(h5), .markdown-content :deep(h6) {
  margin: 1em 0 0.5em;
  font-size: 1.1em;
  line-height: 1.5;
}

.markdown-content :deep(ul), .markdown-content :deep(ol) {
  padding-left: 1.5em;
}

.markdown-content :deep(blockquote) {
  border-left: 3px solid var(--site-primary);
  padding-left: 14px;
  color: var(--site-muted);
}

.markdown-content :deep(code) {
  font-family: var(--font-mono);
  font-size: 0.87em;
  background: #e1eeea;
  padding: 2px 5px;
  border-radius: 4px;
}

.markdown-content :deep(pre) {
  max-width: 100%;
  overflow-x: auto;
  padding: 14px;
  background: #e7f1ee;
  border: 1px solid var(--site-border);
  border-radius: 8px;
  white-space: pre;
  overflow-wrap: normal;
}

.markdown-content :deep(pre code) {
  padding: 0;
  background: transparent;
}

.markdown-content :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
  white-space: nowrap;
  overflow-wrap: normal;
}

.markdown-content :deep(th), .markdown-content :deep(td) {
  padding: 8px 12px;
  border: 1px solid #bdd6ce;
}

.markdown-content :deep(th) {
  background: var(--site-soft);
}

.markdown-content :deep(a) {
  color: var(--site-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.markdown-content :deep(img) {
  max-width: 100%;
  height: auto;
}

.markdown-content :deep(hr) {
  border: 0;
  border-top: 1px solid var(--site-border);
  margin-block: 16px;
}

.message-sources {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, #39c5bb 28%, transparent);
}

.message-sources-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: #258f88;
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: 0.02em;
}

.message-sources-list {
  display: grid;
  gap: 7px;
}

.message-source {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  padding: 8px 10px;
  color: inherit;
  text-decoration: none;
  background: color-mix(in srgb, #39c5bb 8%, transparent);
  border: 1px solid color-mix(in srgb, #39c5bb 24%, transparent);
  border-radius: 9px;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.message-source:hover {
  background: color-mix(in srgb, #39c5bb 14%, transparent);
  border-color: color-mix(in srgb, #39c5bb 48%, transparent);
}

.message-source:focus-visible {
  outline: 2px solid #39c5bb;
  outline-offset: 2px;
}

.message-source-copy {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.message-source-title {
  font-size: 0.78rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.message-source-domain {
  color: var(--site-muted);
  font-size: 0.66rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.message-source > .v-icon {
  flex-shrink: 0;
  color: #258f88;
}

.input-area {
  padding: 18px 24px 12px;
  border-top: 1px solid var(--site-border);
  flex-shrink: 0;
}

.composer-label {
  display: block;
  margin-bottom: 6px;
  color: var(--site-muted);
  font-size: 0.75rem;
}

.input-row {
  display: flex;
  align-items: end;
  gap: 12px;
}

.input-tools {
  display: flex;
  align-items: center;
  margin-bottom: 4px;
}

.chat-image-drafts,
.chat-message-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chat-image-drafts {
  width: max-content;
  max-width: 100%;
  list-style: none;
  padding: 8px;
  margin: 0 0 8px;
  border: 1px solid var(--site-border);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.chat-image-draft {
  position: relative;
}

.chat-image-draft img,
.chat-message-images img {
  display: block;
  border-radius: 8px;
}

.chat-image-draft img {
  width: 72px;
  height: 72px;
  object-fit: cover;
}

.chat-image-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: 0 1px 4px rgb(0 0 0 / 22%);
  cursor: pointer;
}

.chat-image-remove:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.chat-image-remove:disabled {
  opacity: 0.6;
  cursor: default;
}

.chat-image-upload-status {
  position: absolute;
  bottom: 2px;
  left: 2px;
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  padding: 2px 4px;
  font-size: 0.7rem;
}

.chat-message-images button {
  display: block;
  max-width: 100%;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  cursor: zoom-in;
}

.chat-message-images button:focus-visible {
  outline-offset: -3px;
}

.chat-message-images img {
  max-width: min(100%, 240px);
  max-height: 240px;
  object-fit: contain;
}

.bubble-images-only .chat-message-images button {
  min-width: 0;
}

.bubble-images-only .chat-message-images img {
  max-width: min(380px, calc(100vw - 96px));
  max-height: 320px;
  border-radius: 0;
}

.chat-message-images + .message-text {
  margin-top: 8px;
}

.message-input {
  min-width: 0;
}

.send-btn {
  min-width: 100px;
  height: 56px !important;
}

.input-note {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px;
  color: var(--site-muted);
  font-size: 0.65rem;
  margin-top: var(--site-space-1);
  min-height: 18px;
}

.mobile-conversations-toggle {
  display: none;
}

.drawer-card {
  height: 100%;
  border-radius: 0 20px 20px 0 !important;
}

@media (max-width: 959px) {
  .chatbox-page {
    padding: 20px 20px 16px;
  }
  .desktop-conversations {
    display: none;
  }
  .mobile-conversations-toggle {
    display: inline-grid;
    flex-shrink: 0;
  }
  .chat-header {
    padding: 14px 16px;
    gap: 10px;
  }
}

@media (max-width: 600px) {
  .chatbox-page {
    padding: 12px 12px max(12px, env(safe-area-inset-bottom));
    min-height: 0;
  }
  .chat-page-heading {
    display: none;
  }
  .chat-area {
    border-radius: 16px;
  }
  .chat-header {
    padding: var(--site-space-1);
    gap: 6px;
  }
  .header-avatar {
    display: none;
  }
  .chat-header h2 {
    font-size: 0.9rem;
  }
  .chat-header p {
    font-size: 0.65rem;
  }
  .chat-settings-trigger {
    width: 36px;
    height: 36px;
  }
  .messages-area {
    padding: 16px 12px;
    gap: 20px;
  }
  .message-bubble-wrapper {
    max-width: calc(100% - 42px);
  }
  .message-bubble {
    padding: 11px 13px;
  }
  .input-area {
    padding: 12px 10px 8px;
  }
  .input-row {
    gap: var(--site-space-1);
  }
  .send-btn {
    min-width: 76px;
    padding-inline: 12px;
    font-size: 0.8rem;
  }
  .send-btn :deep(.v-btn__prepend) {
    display: none;
  }
  .chat-state h3 {
    font-size: 1.25rem;
  }
  .chat-state p {
    font-size: 0.8rem;
  }
  .email-config-content {
    padding: 24px 20px max(24px, env(safe-area-inset-bottom));
  }
  .email-config-workspace {
    min-height: 400px;
  }
  .email-editor-panel {
    padding: 18px 16px;
  }
  .email-config-intro {
    align-items: flex-start;
    gap: 14px;
    margin-bottom: 24px;
  }
  .email-config-icon {
    width: 56px;
    height: 56px;
    flex-basis: 56px;
  }
  .email-config-intro h2 {
    font-size: 1.25rem;
  }
  .oauth-service-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    padding: 16px;
  }
  .oauth-service-heading {
    align-items: flex-start;
  }
  .oauth-service-action {
    width: 100%;
  }
  .outlook-subscription-heading {
    align-items: flex-start;
    gap: 12px;
    padding: 18px 16px;
  }
  .mail-subscription-section-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .mail-subscription-section-heading > .v-btn {
    width: 100%;
  }
  .outlook-subscription-meta {
    padding: 18px 16px;
  }
  .outlook-subscription-meta > div {
    grid-template-columns: minmax(0, 1fr);
    gap: 5px;
  }
  .imap-subscription-note {
    padding: 0 16px 18px;
  }
  .email-config-actions .v-btn:last-child {
    flex: 1;
  }
  .email-config-actions {
    flex-wrap: wrap;
  }
  .email-config-test-button {
    width: 100%;
    margin-right: 0;
  }
}

@media (max-height: 550px) {
  .chat-page-heading {
    display: none;
  }
  .chatbox-page {
    min-height: 0;
    padding-block: var(--site-space-1);
  }
  .input-note {
    display: none;
  }
  .chat-header {
    padding-block: 6px;
  }
  .input-area {
    padding-block: var(--site-space-1);
  }
  .chat-state {
    padding-block: var(--site-space-1);
  }
  .state-icon {
    display: none;
  }
}
.ai-profile-content {
  padding: clamp(24px, 5vw, 48px) 24px 56px;
}

.ai-profile-shell {
  width: min(720px, 100%);
  margin-inline: auto;
}

.ai-profile-intro {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 28px;
}

.ai-profile-icon {
  display: grid;
  width: 64px;
  height: 64px;
  flex: 0 0 64px;
  place-items: center;
  border-radius: 20px;
  background: var(--site-soft);
}

.ai-profile-intro h2 {
  margin: 4px 0 8px;
  color: var(--site-text);
  font-size: clamp(1.5rem, 3vw, 2rem);
}

.ai-profile-intro p:last-child {
  margin: 0;
  color: var(--site-muted);
}

.ai-profile-form {
  display: grid;
  gap: 6px;
}

.ai-profile-alert {
  margin-bottom: 8px;
}

.ai-profile-state {
  display: grid;
  min-height: 240px;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: var(--site-muted);
}

.ai-profile-save-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  color: rgb(var(--v-theme-error));
}

.ai-profile-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

@media (max-width: 600px) {
  .ai-profile-content {
    padding-inline: 20px;
  }

  .ai-profile-intro {
    gap: 12px;
  }

  .ai-profile-icon {
    width: 52px;
    height: 52px;
    flex-basis: 52px;
    border-radius: 16px;
  }

  .ai-profile-actions {
    flex-direction: column-reverse;
  }

  .ai-profile-actions .v-btn {
    width: 100%;
  }
}
</style>
