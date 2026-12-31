# Java & Spring Boot Quickstart (`com.loambase.osdk`)

Includes:

- Spring Boot 3 auto-configuration via `loambase-osdk-spring-boot-starter`
- Pure JDK 8 client usage via `PlainJavaClientExample` (`loambase-osdk-runtime`)
- JUnit 5 integration test covering query/filter, aggregate, derived metric, Action 2PC, CLS masking, and 403 isolation

```bash
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token mvn test
```
