import {
    useEffect,
  } from 'react'
  
  import BalanceCard from '../../components/dashboard/BalanceCard'
  import DashboardLoader from '../../components/dashboard/DashboardLoader'
  import QuickActions from '../../components/dashboard/QuickActions'
  import FxConverterCard from '../../components/dashboard/FxConverterCard'
  import RecentActivity from '../../components/dashboard/RecentActivity'
  
  import {
    useDashboardStore,
  } from '../../store/dashboard.store'
  
  /*
  =========================================================
  DASHBOARD PAGE
  =========================================================
  */
  function DashboardPage() {
    const isLoading =
      useDashboardStore(
        (state) => state.isLoading,
      )
  
    const fetchDashboardData =
      useDashboardStore(
        (state) => state.fetchDashboardData,
      )
  
    /*
  =========================================================
  DASHBOARD INITIAL LOADING
  =========================================================
  */
    useEffect(() => {
      fetchDashboardData()
    }, [fetchDashboardData])
  
    /*
  =========================================================
  LOADING STATE
  =========================================================
  */
    if (isLoading) {
      return <DashboardLoader />
    }
  
    return (
      <div
        className="
          dashboard-page
          min-h-[calc(100vh-134px)]
          px-5
          py-6
          pb-10
          lg:px-8
          lg:py-6
          lg:pb-10
        "
      >
        <div
          className="
            mx-auto
            grid
            max-w-[1128px]
            mb-20
            grid-cols-1
            items-start
            gap-5
            xl:grid-cols-[minmax(0,1.6fr)_minmax(360px,1fr)]
          "
        >
          {/* =================================================
              LEFT COLUMN
              ================================================= */}
          <div className="min-w-0">
            <BalanceCard />
  
            <QuickActions />

            <FxConverterCard />
          </div>
  
          {/* =================================================
              RIGHT COLUMN
              ================================================= */}
          <RecentActivity />
        </div>
      </div>
    )
  }
  
  export default DashboardPage