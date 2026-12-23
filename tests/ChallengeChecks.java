import java.time.*;
import java.time.temporal.*;
import java.util.*;
class ChallengeChecks {
  static int tests;
  static void eq(String name,Object actual,Object expected) {
    if(!Objects.equals(actual,expected))throw new AssertionError(name+" expected "+expected+" got "+actual);
    System.out.println(++tests+" PASS "+name);
  }
  static LocalDate d(String s) {return LocalDate.parse(s);}
  static final int[] units={2,4,4,3,4,3};
  static int rakats(int[] count) {
    int n=0;for(int i=0;i<6;i++)n+=count[i]*units[i];return n;
  }
  static List<Integer> distribute(int remaining,int days){
    if(days<=0||remaining<0)return List.of();
    List<Integer> parts=new ArrayList<>();
    for(int i=0;i<days;i++)parts.add(remaining/days+(i<remaining%days?1:0));
    return parts;
  }
  static LocalDate monthly(YearMonth m,int day,boolean lastDayFallback) {
    if(m.isValidDay(day))return m.atDay(day);
    return lastDayFallback?m.atEndOfMonth():null;
  }
  static List<LocalDate> week(LocalDate first,Set<DayOfWeek> days){
    return first.datesUntil(first.plusWeeks(1)).filter(x->days.contains(x.getDayOfWeek())).toList();
  }
  static LocalDate seminar(YearMonth m){
    return m.atEndOfMonth().with(TemporalAdjusters.previousOrSame(DayOfWeek.SUNDAY));
  }
  static List<LocalDate> seminarDates(YearMonth month, int rule) {
    LocalDate second = month.atDay(1).with(TemporalAdjusters.dayOfWeekInMonth(2,DayOfWeek.SUNDAY));
    return switch(rule){
      case 0 -> List.of(seminar(month));
      case 1 -> List.of(month.atDay(20));
      case 2 -> List.of(second,seminar(month));
      default -> throw new IllegalArgumentException();
    };
  }
  static class Inbox {
    final Set<String> used=new HashSet<>(),closed=new HashSet<>();
    boolean fire(String id,LocalDate day,LocalDate now,int slot,boolean allowed) {
      String event=id+day;
      return allowed && day.equals(now)&&!closed.contains(event)&&used.add(event+"-"+slot);
    }
  }
  public static void main(String[] argv){
    int[] two={2,2,2,2,2,2};
    LocalDate start=d("2024-03-04");
    eq("fifth day inclusive",start.plusDays(4),d("2024-03-08"));
    eq("daily pace",distribute(200,5),List.of(40,40,40,40,40));
    eq("two full sets per day",rakats(two),40);
    eq("number of whole prayers in five days",Arrays.stream(two).sum()*5,60);
    eq("five day rakat goal",5*rakats(two),200);
    eq("after 32",distribute(168,4),List.of(42,42,42,42));
    eq("partial day redistribution",distribute(167,4),List.of(42,42,42,41));
    eq("past due",distribute(10,0),List.of());
    eq("over target",Math.max(0,200-202),0);
    eq("small remaining balance",rakats(new int[]{1,0,0,0,0,0})<200,true);
    eq("five task stages",distribute(5,5),List.of(1,1,1,1,1));
    eq("undo Fajr from challenge",rakats(two)-units[0],38);
    YearMonth march=YearMonth.from(start);
    eq("last Sundays",List.of(seminar(march),seminar(march.plusMonths(1)),seminar(march.plusMonths(2))),List.of(d("2024-03-31"),d("2024-04-28"),d("2024-05-26")));
    eq("two unique weekdays",week(start,EnumSet.of(DayOfWeek.MONDAY,DayOfWeek.THURSDAY)),List.of(start,d("2024-03-07")));
    eq("two monthly dates",List.of(monthly(march,5,false),monthly(march,20,false)),List.of(d("2024-03-05"),d("2024-03-20")));
    eq("skip nonexistent date",monthly(march.minusMonths(1),31,false),null);
    eq("leap day fallback",monthly(march.minusMonths(1),31,true),d("2024-02-29"));
    eq("ordinary year fallback",monthly(YearMonth.of(2025,2),31,true),d("2025-02-28"));
    eq("same-day fallback collision",new HashSet<>(List.of(monthly(march.minusMonths(1),30,true),monthly(march.minusMonths(1),31,true))).size(),1);
    Inbox inbox=new Inbox();LocalDate event=seminar(march);
    eq("disabled notifications",inbox.fire("A",event,event,0,false),false);
    eq("on selected day",inbox.fire("A",event,event,0,true),true);
    eq("duplicate callback",inbox.fire("A",event,event,0,true),false);
    eq("separate seminar",inbox.fire("B",event,event,0,true),true);
    eq("no next-day catch-up",inbox.fire("C",event,event.plusDays(1),0,true),false);
    eq("same series next month",inbox.fire("A",seminar(march.plusMonths(1)),seminar(march.plusMonths(1)),0,true),true);
    inbox.closed.add("report"+event);
    eq("done suppresses follow-up",inbox.fire("report",event,event,1,true),false);
    inbox.closed.add("A"+event);
    eq("completion only closes one occurrence",inbox.fire("A",seminar(march.plusMonths(2)),seminar(march.plusMonths(2)),0,true),true);
    System.out.println("Passed "+tests+" challenge and reminder checks.");
    int prior=tests;
    record Session(String category,int units){}
    Map<String,Session> log=new HashMap<>();
    log.put("fajr",new Session("main",2));log.put("dhuhr",new Session("main",4));
    log.put("a",new Session("sunnah",2));log.put("a",new Session("sunnah",2));log.put("b",new Session("nafl",2));
    log.put("past",new Session("qaza",2));
    eq("current sessions",log.values().stream().filter(s->!s.category.equals("qaza")).count(),4L);
    eq("combined current rakats",log.values().stream().filter(s->!s.category.equals("qaza")).mapToInt(Session::units).sum(),10);
    eq("main unchanged",log.values().stream().filter(s->s.category.equals("main")).count(),2L);
    eq("only Qaza credited",log.values().stream().filter(s->s.category.equals("qaza")).mapToInt(Session::units).sum(),2);
    log.put("b",new Session("sunnah",2));
    eq("reclassification keeps one record",log.size(),5);
    log.remove("b");eq("undo one session",log.values().stream().filter(s->!s.category.equals("qaza")).mapToInt(Session::units).sum(),8);
    Map<String,Integer> beads=new HashMap<>(Map.of("Tasbih",18,"Durood",0,"Istighfar",0));
    beads.merge("Istighfar",1,Integer::sum);beads.merge("Durood",2,Integer::sum);
    eq("independent counts",beads.get("Tasbih"),18);
    eq("all repetitions",beads.values().stream().mapToInt(x->x).sum(),21);
    System.out.println("Passed "+(tests-prior)+" current-day and Tasbeeh checks.");
    prior=tests;
    eq("five Sundays",seminarDates(march,2),List.of(d("2024-03-10"),d("2024-03-31")));
    eq("four Sundays",seminarDates(march.plusMonths(1),2),List.of(d("2024-04-14"),d("2024-04-28")));
    eq("20th regardless of weekday",seminarDates(march,1),List.of(d("2024-03-20")));
    eq("February with leap day",seminarDates(YearMonth.of(2024,2),2),List.of(d("2024-02-11"),d("2024-02-25")));
    eq("February starting Sunday",seminarDates(YearMonth.of(2026,2),2),List.of(d("2026-02-08"),d("2026-02-22")));
    eq("after December",seminarDates(YearMonth.of(2024,12).plusMonths(1),0),List.of(d("2025-01-26")));
    Inbox lecture=new Inbox();
    LocalDate early=d("2024-03-10"),late=d("2024-03-31");
    lecture.closed.add("seminar"+early);
    eq("only early one skipped",lecture.fire("seminar",early,early,0,true),false);
    eq("late occurrence still active",lecture.fire("seminar",late,late,0,true),true);
    eq("one alert on last Sunday",lecture.fire("seminar",late,late,0,true),false);
    boolean consistent=true;
    for(YearMonth m=YearMonth.of(2000,1);m.getYear()<2400;m=m.plusMonths(1)){
      var sunday=m.atDay(1).datesUntil(m.plusMonths(1).atDay(1)).filter(x->x.getDayOfWeek()==DayOfWeek.SUNDAY).toList();
      var last=sunday.get(sunday.size()-1);
      consistent&=seminarDates(m,0).equals(List.of(last)) && seminarDates(m,1).equals(List.of(m.atDay(20))) && seminarDates(m,2).equals(List.of(sunday.get(1),last));
    }
    eq("all three rules across 4800 months",consistent,true);
    System.out.println("Passed "+(tests-prior)+" extra monthly seminar checks.");
  }
}
