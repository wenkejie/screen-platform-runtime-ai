<template>
  <section class="yiku-screen">
    <div class="yiku-topbar">
      <button type="button" class="yiku-tab active">参数库</button>
      <button type="button" class="yiku-tab">知识库</button>
    </div>

    <div class="yiku-heading">
      <span class="yiku-heading-icon">▥</span>
      <strong>参数总体情况</strong>
    </div>

    <section class="yiku-card yiku-summary">
      <h2 class="yiku-card-title">参数表单数量分布</h2>
      <div class="yiku-summary-content">
        <div class="yiku-donut-wrap">
          <div class="yiku-donut" aria-hidden="true">
            <span class="yiku-donut-hole" />
          </div>
        </div>
        <div class="yiku-legend">
          <div class="yiku-legend-row">
            <span class="dot dot-blue" />
            <span>订阅参数表单</span>
            <strong>85</strong>
            <em>61.15%</em>
          </div>
          <div class="yiku-legend-row">
            <span class="dot dot-green" />
            <span>同步参数表单</span>
            <strong>32</strong>
            <em>23.02%</em>
          </div>
          <div class="yiku-legend-row">
            <span class="dot dot-yellow" />
            <span>管理参数表单</span>
            <strong>22</strong>
            <em>15.83%</em>
          </div>
          <div class="yiku-total-row">
            <span>总计</span>
            <strong>139</strong>
          </div>
        </div>
      </div>
    </section>

    <section class="yiku-grid-2">
      <article class="yiku-card">
        <h3 class="yiku-card-title">代码参数</h3>
        <div class="yiku-metric-list">
          <div>
            <span>代码参数表单数量</span>
            <strong>45</strong>
          </div>
          <div>
            <span>代码参数量</span>
            <strong>32,580</strong>
          </div>
          <div>
            <span>代码参数月增量</span>
            <strong class="positive">+1,250</strong>
          </div>
        </div>
      </article>
      <article class="yiku-card">
        <h3 class="yiku-card-title">规则参数</h3>
        <div class="yiku-metric-list">
          <div>
            <span>规则参数表单数量</span>
            <strong>38</strong>
          </div>
          <div>
            <span>规则参数量</span>
            <strong>28,740</strong>
          </div>
          <div>
            <span>规则参数月增量</span>
            <strong class="positive">+980</strong>
          </div>
        </div>
      </article>
    </section>

    <section class="yiku-grid-2">
      <article class="yiku-card yiku-stat-card">
        <div class="yiku-stat-icon yiku-stat-icon-cyan">⇄</div>
        <span>参数服务对接总次数</span>
        <strong>1,258,340</strong>
      </article>
      <article class="yiku-card yiku-stat-card">
        <div class="yiku-stat-icon yiku-stat-icon-blue">⌕</div>
        <span>参数查询总次数</span>
        <strong>3,845,210</strong>
      </article>
    </section>
  </section>
</template>
