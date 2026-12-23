#include "Cellule9Game.h"
#include "C9Geometry.h"
#include "Components/BoxComponent.h"
#include "Components/SceneComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/AudioComponent.h"
#include "Components/TextRenderComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/World.h"
#include "Sound/SoundBase.h"

namespace
{
    UProceduralMeshComponent* MakeMesh(AActor* Owner, USceneComponent* Parent,
        const FC9Geometry& Body, const FC9Geometry& Lights)
    {
        auto* Mesh = NewObject<UProceduralMeshComponent>(Owner);
        Mesh->SetupAttachment(Parent);
        Mesh->SetMobility(EComponentMobility::Movable);
        Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mesh->SetCastShadow(false);
        Mesh->RegisterComponent();
        if (Body.Vertices.Num()) { Body.Apply(Mesh, 0); Mesh->SetMaterial(0, C9Art::Surface()); }
        if (Lights.Vertices.Num()) { Lights.Apply(Mesh, 1); Mesh->SetMaterial(1, C9Art::Glow()); }
        return Mesh;
    }

    void Sign(AActor* Owner, USceneComponent* Parent, FVector At, FRotator Rotation,
        const FString& Text, float Size, FLinearColor Color)
    {
        auto* T = NewObject<UTextRenderComponent>(Owner);
        T->SetupAttachment(Parent);
        T->SetRelativeLocation(At);
        T->SetRelativeRotation(Rotation);
        T->SetText(FText::FromString(Text));
        T->SetWorldSize(Size);
        T->SetHorizontalAlignment(EHTA_Center);
        T->SetTextRenderColor(Color.ToFColor(true));
        T->SetCastShadow(false);
        T->RegisterComponent();
    }
}

ACellule9World::ACellule9World()
{
    PrimaryActorTick.bCanEverTick = true;
    Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
    SetRootComponent(Root);
}

void ACellule9World::CollisionBox(FVector Position, FVector Extent)
{
    auto* Box = NewObject<UBoxComponent>(this);
    Box->SetupAttachment(Root);
    Box->SetRelativeLocation(Position);
    Box->SetBoxExtent(Extent);
    Box->SetCollisionProfileName(TEXT("BlockAll"));
    Box->SetHiddenInGame(true);
    Box->RegisterComponent();
}

void ACellule9World::BuildCar(int32 Index)
{
    const float X = Index * 1800.f;
    FC9Geometry B, L;
    const FLinearColor Panel=Index==0 ? C9Art::Enamel() :
        Index==1 ? FLinearColor(.13f,.23f,.23f) : FLinearColor(.12f,.15f,.14f);
    const FLinearColor Upholstery=Index==2 ? FLinearColor(.16f,.055f,.045f) : C9Art::Seat();
    auto Box = [&](float A, float Y, float Z, float SX, float SY, float SZ,
        FLinearColor C, float R=2.f) { B.Box(FVector(X+A,Y,Z), FVector(SX,SY,SZ), C, R); };
    auto Glow = [&](float A, float Y, float Z, float SX, float SY, float SZ, FLinearColor C)
        { L.Box(FVector(X+A,Y,Z), FVector(SX,SY,SZ), C, 1.f); };

    // Floor panels, brass inlays and a continuous rubber walkway.
    Box(900,0,-12,1800,330,24,C9Art::Rubber());
    Box(900,0,1,1798,94,2,C9Art::Metal());
    for (int32 I=0; I<18; ++I)
    {
        const float A=50+I*100;
        const FLinearColor Tile = I%2 ? C9Art::Rubber() : FLinearColor(.052f,.06f,.055f);
        for (int32 S : {-1,1})
            Box(A,S*105,1,98,108,2,Tile,1);
        Box(A,0,2,97,88,2,C9Art::Rubber(),1);
        for (float D : {-32.f,32.f}) Box(A,D,3.2f,3,7,1,C9Art::Metal(),.4f);
    }
    for (float Y : {-48.f,48.f})
        Box(900,Y,3,1795,2,2,C9Art::Amber(),.6f);
    Box(900,0,274,1800,330,18,C9Art::Ivory());
    CollisionBox(FVector(X+900,0,-12), FVector(900,165,12));
    CollisionBox(FVector(X+900,0,274), FVector(900,165,9));

    for (int32 S : {-1,1})
    {
        const float Y=S*160.f;
        Box(900,Y,48,1800,12,96,Panel);
        Box(900,Y,154,1800,10,118,Panel);
        Box(900,Y,244,1800,12,60,C9Art::Ivory());
        Box(900,Y-S*7,12,1798,5,20,C9Art::Metal());
        Box(900,Y-S*8,95,1798,8,7,C9Art::Metal());
        Box(900,Y-S*8,213,1798,8,6,C9Art::Metal());
        CollisionBox(FVector(X+900,Y,133),FVector(900,6,133));
        for (int32 I=0; I<7; ++I)
        {
            const float A=130+I*245;
            // Recessed windows with raised seals and layered frames.
            Box(A,Y-S*2,154,220,8,110,C9Art::Metal(),8);
            Box(A,Y-S*7,154,207,5,98,C9Art::Glass(),6);
            Box(A,Y-S*10,107,208,3,3,C9Art::Enamel(),1);
            Box(A-95,Y-S*10,154,2,3,85,C9Art::Enamel(),1);
            Box(A,Y-S*10,198,200,3,3,C9Art::Enamel(),1);
            for (float Z : {131.f,176.f})
                Box(A,Y-S*10,Z,188,2,1,FLinearColor(.055f,.09f,.09f),.4f);
            Box(A,Y-S*9,45,230,4,70,C9Art::Enamel(),5);
            for (float D : {-102.f,102.f})
                Box(A+D,Y-S*12,74,3,3,3,C9Art::Amber(),1);
            // Upholstered benches, piping, backrests and tubular armrests.
            Box(A,S*121,22,92,42,37,C9Art::Metal(),4);
            Box(A,S*111,45,112,58,14,Upholstery,6);
            Box(A,S*139,74,112,15,58,Upholstery,7);
            Box(A,S*108,51,106,2,2,C9Art::Amber(),.7f);
            Box(A,S*137,93,104,2,2,C9Art::Amber(),.7f);
            for (float D : {-54.f,54.f})
            {
                Box(A+D,S*113,59,5,47,5,C9Art::Metal(),2);
                Box(A+D,S*130,49,5,5,23,C9Art::Metal(),2);
            }
            CollisionBox(FVector(X+A,S*119,39),FVector(56,31,39));
        }
        // Overhead luggage rail.
        Box(870,S*135,226,1690,5,5,C9Art::Metal(),2);
        for (int32 I=0; I<8; ++I)
            Box(35+I*240,S*143,234,4,22,20,C9Art::Metal(),2);
    }
    for (int32 I=0; I<9; ++I)
    {
        const float A=100+I*200;
        Box(A,0,263,173,54,10,C9Art::Metal(),4);
        Glow(A,0,257,156,40,4,Index==2 && I%3==0 ? C9Art::Amber() : C9Art::Tube());
        Box(A+95,0,262,7,314,8,C9Art::Enamel(),3);
    }
    MakeMesh(this,Root,B,L);
    Sign(this,Root,FVector(X+1650,149,232),FRotator(0,-90,0),
        FString::Printf(TEXT("C9  /  %02d"),Index+1),17,C9Art::Ivory());

    // Small local lights keep the mobile rendering path independent of Lumen.
    for (int32 I=0; I<4; ++I)
    {
        auto* Lamp = NewObject<UPointLightComponent>(this);
        Lamp->SetupAttachment(Root);
        Lamp->SetMobility(EComponentMobility::Movable);
        Lamp->SetRelativeLocation(FVector(X+225+I*450,0,224));
        Lamp->SetIntensityUnits(ELightUnits::Lumens);
        Lamp->SetIntensity(Index==2 ? 1100.f : 2200.f);
        Lamp->SetLightColor(Index==2 ? C9Art::Amber() : C9Art::Tube());
        Lamp->SetAttenuationRadius(480.f);
        Lamp->SetCastShadows(false);
        Lamp->RegisterComponent();
        Lamps.Add(Lamp);
    }
}

void ACellule9World::BeginPlay()
{
    Super::BeginPlay();
    for (int32 I=0; I<3; ++I) BuildCar(I);
    FC9Geometry B,L;
    for (float X : {0.f,1800.f,3600.f,5400.f})
    {
        for (float Y : {-106.f,106.f})
        {
            B.Box(FVector(X,Y,133),FVector(15,112,266),C9Art::Enamel(),4);
            CollisionBox(FVector(X,Y,133),FVector(7.5,56,133));
        }
        B.Box(FVector(X,0,248),FVector(16,101,36),C9Art::Metal(),3);
        CollisionBox(FVector(X,0,248),FVector(8,50,18));
        for (float Y : {-51.f,51.f})
            B.Box(FVector(X,Y,114),FVector(20,7,228),C9Art::Metal(),3);
    }
    for (int32 I=0; I<2; ++I)
    {
        auto* Door=GetWorld()->SpawnActor<ACellule9Door>(FVector((I+1)*1800,0,0),FRotator::ZeroRotator);
        Doors.Add(Door);
    }
    // End caps close the first and last carriage.
    for (float X : {0.f,5400.f})
    {
        B.Box(FVector(X,0,113),FVector(15,100,226),C9Art::Metal(),4);
        CollisionBox(FVector(X,0,113),FVector(8,50,113));
    }
    MakeMesh(this,Root,B,L);
    // A distant, motionless figure appears briefly during the later passages.
    FC9Geometry Shadow, Empty;
    Shadow.Box(FVector(0,0,119),FVector(22,42,65),C9Art::Rubber(),10);
    Shadow.Box(FVector(0,0,163),FVector(24,49,26),C9Art::Metal(),8);
    Shadow.Box(FVector(0,0,191),FVector(23,25,30),C9Art::Rubber(),10);
    for (float S : {-1.f,1.f})
    {
        Shadow.Box(FVector(0,S*28,132),FVector(13,13,53),C9Art::Rubber(),6);
        Shadow.Box(FVector(0,S*12,60),FVector(16,16,69),C9Art::Rubber(),6);
    }
    Echo=MakeMesh(this,Root,Shadow,Empty);
    Echo->SetVisibility(false);
    for (int32 I=0; I<3; ++I)
    {
        auto* Terminal=GetWorld()->SpawnActor<ACellule9Terminal>(
            FVector(I*1800+1680,-139,145),FRotator::ZeroRotator);
        if (Terminal) Terminal->Setup(I,this);
    }
    const FVector RelayPositions[] = {
        FVector(2070,139,145), FVector(2620,-139,145), FVector(4120,139,145)
    };
    for (int32 I=0; I<3; ++I)
    {
        auto* Relay=GetWorld()->SpawnActor<ACellule9Terminal>(RelayPositions[I],FRotator::ZeroRotator);
        if (Relay)
        {
            // The positive-side relay faces the aisle.
            if (RelayPositions[I].Y>0) Relay->SetActorRotation(FRotator(0,180,0));
            Relay->Setup(I==2 ? 2 : 1,this,I);
        }
    }
    USoundBase* Loop=LoadObject<USoundBase>(nullptr,TEXT("/Game/CELLULE9_Art/S_Train.S_Train"));
    if (Loop)
    {
        Ambience=NewObject<UAudioComponent>(this);
        Ambience->SetupAttachment(Root);
        Ambience->SetSound(Loop);
        Ambience->SetVolumeMultiplier(.48f);
        Ambience->bAutoDestroy=false;
        Ambience->RegisterComponent();
        Ambience->Play();
    }
}

void ACellule9World::Activate(int32 InStage)
{
    if (InStage!=Stage || Completed()) return;
    if (!Ready(InStage))
    {
        Feedback=TEXT("Transmission suspendue : activez les relais du wagon.");
        FeedbackTime=GetWorld()->GetTimeSeconds();
        return;
    }
    ++Stage;
    StageTime=GetWorld()->GetTimeSeconds();
    if (Doors.IsValidIndex(InStage) && Doors[InStage]) Doors[InStage]->Unlock();
    if (USoundBase* S=LoadObject<USoundBase>(nullptr,TEXT("/Game/CELLULE9_Art/S_Confirm.S_Confirm")))
        UGameplayStatics::PlaySound2D(this,S,.7f);
}
bool ACellule9World::RelayActive(int32 Relay) const
{
    return Relay>=0 && Relay<3 && Relays[Relay];
}
bool ACellule9World::Ready(int32 InStage) const
{
    return InStage==0 || (InStage==1 && Relays[0] && Relays[1]) || (InStage==2 && Relays[2]);
}
void ACellule9World::ActivateRelay(int32 Relay)
{
    if (Relay<0 || Relay>=3 || Relays[Relay]) return;
    const int32 RequiredStage=Relay==2 ? 2 : 1;
    if (Stage!=RequiredStage) return;
    Relays[Relay]=true;
    Feedback=FString::Printf(TEXT("Relais %02d activé."),Relay+1);
    FeedbackTime=GetWorld()->GetTimeSeconds();
    if (USoundBase* S=LoadObject<USoundBase>(nullptr,TEXT("/Game/CELLULE9_Art/S_Confirm.S_Confirm")))
        UGameplayStatics::PlaySound2D(this,S,.5f);
}

FString ACellule9World::Chapter() const
{
    if (Completed()) return TEXT("FIN DE SERVICE");
    const TCHAR* Titles[]={TEXT("01  /  Le protocole"),TEXT("02  /  Le transit"),TEXT("03  /  La sortie")};
    return Titles[FMath::Clamp(Stage,0,2)];
}
FString ACellule9World::Objective() const
{
    if (Completed()) return TEXT("Transmission terminée. Fin de la ligne.");
    if (Stage==1 && !Ready(1))
        return FString::Printf(TEXT("Activez les relais du wagon.  %d / 2"),int32(Relays[0])+int32(Relays[1]));
    if (Stage==2 && !Ready(2)) return TEXT("Activez le dernier relais.  0 / 1");
    return TEXT("Repérez le terminal au fond du wagon et validez le protocole.");
}
FString ACellule9World::Transmission() const
{
    if (GetWorld()->GetTimeSeconds()-FeedbackTime<4.f) return Feedback;
    if (GetWorld()->GetTimeSeconds()-StageTime>8.f) return FString();
    const TCHAR* Lines[]={
        TEXT("Transmission 01 : restez dans le couloir. Validez le terminal de service."),
        TEXT("Transmission 02 : le wagon suivant ne figure sur aucun plan."),
        TEXT("Transmission 03 : ignorez les silhouettes. Confirmez la sortie."),
        TEXT("Transmission finale : votre trajet a ete enregistre.")
    };
    return Lines[FMath::Clamp(Stage,0,3)];
}

void ACellule9World::Tick(float Dt)
{
    Super::Tick(Dt);
    LightClock+=Dt;
    if (LightClock<.25f) return;
    LightClock=0.f;
    const APawn* P=UGameplayStatics::GetPlayerPawn(this,0);
    const FVector Here=P ? P->GetActorLocation() : FVector::ZeroVector;
    if (Echo)
    {
        if (EchoTime>0.f)
        {
            EchoTime-=.25f;
            if (EchoTime<=0.f) Echo->SetVisibility(false);
        }
        if (Stage>0 && Stage<3 && !EchoSeen[Stage] && Here.X>Stage*1800+500)
        {
            EchoSeen[Stage]=true;
            Echo->SetRelativeLocation(FVector(Stage*1800+1450,0,0));
            Echo->SetVisibility(true);
            EchoTime=2.5f;
        }
    }
    for (int32 I=0; I<Lamps.Num(); ++I)
    {
        auto* Lamp=Lamps[I];
        if (!Lamp) continue;
        const bool bNear=FVector::DistSquared(Here,Lamp->GetComponentLocation()) < FMath::Square(1550.f);
        Lamp->SetVisibility(bNear);
        const bool bLast=I>=8;
        const float Flicker=bLast && FMath::FRand()<.035f ? .25f : 1.f;
        Lamp->SetIntensity((bLast ? 1100.f : 2200.f)*Flicker);
    }
}
